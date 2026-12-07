import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getDateKeyInTimeZone,
  getIsoWeekKeyFromDateKey,
  getIsoWeekKeyInTimeZone,
  getNextIsoWeekKey,
  getWorkoutLogLookupWindow,
} from "@/lib/date";
import { getEffectiveTrainingDay } from "@/lib/day-override";
import { resolveExerciseClassification } from "@/lib/exercise-classification";
import {
  DAY_ORDER,
  generateWeeklySchedule,
  type CatalogExerciseNode,
  type ExerciseSource,
  type GeneratedWeekResult,
  type PlanOrderMode,
  type RotationConfigInput,
  type RotationMode,
  type UserPlanNode,
  type VariationIntensity,
  type WeekHistorySnapshot,
} from "@/lib/schedule-rotation-engine";
import { WORKOUT_DAY_CONFIG } from "@/lib/workout-template-sync-core";

export type GenerationDaysJsonItem = {
  dayOfWeek: number;
  title: string;
  isRestDay: boolean;
  catalogItemIds: string[];
};

const VALID_MODES = new Set<RotationMode>(["STATIC", "PLAN_ROTATION", "EXERCISE_ROTATION", "HYBRID"]);
const VALID_ORDER_MODES = new Set<PlanOrderMode>(["SEQUENTIAL", "SHUFFLED"]);
const VALID_SOURCES = new Set<ExerciseSource>(["PLANS_ONLY", "PLANS_THEN_CATALOG", "CATALOG"]);
const VALID_INTENSITIES = new Set<VariationIntensity>(["CONSERVATIVE", "BALANCED", "VARIETY"]);

function normalizeRotationMode(value: string | null | undefined): RotationMode {
  return value && VALID_MODES.has(value as RotationMode) ? (value as RotationMode) : "STATIC";
}

function normalizePlanOrderMode(value: string | null | undefined): PlanOrderMode {
  return value && VALID_ORDER_MODES.has(value as PlanOrderMode) ? (value as PlanOrderMode) : "SEQUENTIAL";
}

function normalizeExerciseSource(value: string | null | undefined): ExerciseSource {
  return value && VALID_SOURCES.has(value as ExerciseSource) ? (value as ExerciseSource) : "PLANS_THEN_CATALOG";
}

function normalizeVariationIntensity(value: string | null | undefined): VariationIntensity {
  return value && VALID_INTENSITIES.has(value as VariationIntensity) ? (value as VariationIntensity) : "BALANCED";
}

export function toRotationConfigInput(
  userId: string,
  row: {
    mode: string;
    planOrderMode: string;
    weeksPerPlan: number;
    exerciseSource: string;
    variationIntensity: string;
    avoidSameWeekDuplicates: boolean;
    avoidLastWeekSameDay: boolean;
    allowDayShuffle: boolean;
    autoRotateWeekly: boolean;
    currentPlanId: string | null;
    weeksOnCurrentPlan: number;
    rotationCursor: number;
    shuffleSeed: number;
  } | null,
): RotationConfigInput {
  return {
    userId,
    mode: normalizeRotationMode(row?.mode),
    planOrderMode: normalizePlanOrderMode(row?.planOrderMode),
    weeksPerPlan: Math.max(1, Math.min(4, row?.weeksPerPlan ?? 1)),
    exerciseSource: normalizeExerciseSource(row?.exerciseSource),
    variationIntensity: normalizeVariationIntensity(row?.variationIntensity),
    avoidSameWeekDuplicates: row?.avoidSameWeekDuplicates ?? true,
    avoidLastWeekSameDay: row?.avoidLastWeekSameDay ?? true,
    allowDayShuffle: row?.allowDayShuffle ?? false,
    autoRotateWeekly: row?.autoRotateWeekly ?? true,
    currentPlanId: row?.currentPlanId ?? null,
    weeksOnCurrentPlan: row?.weeksOnCurrentPlan ?? 0,
    rotationCursor: row?.rotationCursor ?? 0,
    shuffleSeed: row?.shuffleSeed ?? 0,
  };
}

export async function bootstrapUserWorkoutPlansIfNeeded(userId: string) {
  const [existingCount, existingConfig, workoutDays, profile] = await Promise.all([
    prisma.userWorkoutPlan.count({ where: { userId } }),
    prisma.userRotationConfig.findUnique({ where: { userId } }),
    prisma.workoutDay.findMany({
      where: { userId },
      orderBy: { dayOfWeek: "asc" },
      include: {
        exercises: {
          orderBy: { orderIndex: "asc" },
          include: { sets: { orderBy: { setIndex: "asc" } } },
        },
      },
    }),
    prisma.gymProfile.findUnique({
      where: { userId },
      select: { appliedWorkoutTemplateId: true, appliedWorkoutTemplate: { select: { name: true } } },
    }),
  ]);

  let firstPlanId: string | null = null;

  if (existingCount === 0 && workoutDays.some((day) => !day.isRestDay || day.exercises.length > 0)) {
    const planName = profile?.appliedWorkoutTemplate?.name || "Lịch hiện tại";
    const dayByWeek = new Map(workoutDays.map((day) => [day.dayOfWeek, day]));

    const created = await prisma.userWorkoutPlan.create({
      data: {
        userId,
        name: planName,
        description: "Tạo tự động từ lịch tuần hiện có.",
        sourceTemplateId: profile?.appliedWorkoutTemplateId ?? null,
        isActiveInRotation: true,
        rotationOrder: 0,
        days: {
          create: WORKOUT_DAY_CONFIG.map((cfg) => {
            const source = dayByWeek.get(cfg.dayOfWeek);
            return {
              dayOfWeek: cfg.dayOfWeek,
              title: source?.title || cfg.title,
              isRestDay: source?.isRestDay ?? true,
              exercises: {
                create: (source?.exercises ?? []).map((exercise, index) => ({
                  catalogItemId: exercise.catalogItemId,
                  orderIndex: index,
                  isPinned: false,
                  note: exercise.note,
                  sets: {
                    create: exercise.sets.map((set) => ({
                      setIndex: set.setIndex,
                      intensityPercent: set.intensityPercent,
                      targetReps: set.targetReps,
                      targetWeightKg: set.targetWeightKg,
                    })),
                  },
                })),
              },
            };
          }),
        },
      },
      select: { id: true },
    });
    firstPlanId = created.id;
  }

  if (!existingConfig) {
    await prisma.userRotationConfig.create({
      data: {
        userId,
        currentPlanId: firstPlanId,
        weeksOnCurrentPlan: firstPlanId ? 1 : 0,
      },
    });
  } else if (firstPlanId && !existingConfig.currentPlanId) {
    await prisma.userRotationConfig.update({
      where: { userId },
      data: { currentPlanId: firstPlanId, weeksOnCurrentPlan: 1 },
    });
  }
}

export async function getClassifiedActiveCatalog(): Promise<CatalogExerciseNode[]> {
  const items = await prisma.exerciseCatalogItem.findMany({
    where: {
      isActive: true,
      NOT: { slug: { startsWith: "qa-" } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      muscleGroup: true,
      movementPattern: true,
      exerciseTier: true,
      equipment: true,
      defaultWeightKg: true,
      imageUrl: true,
      animationUrl: true,
      sortOrder: true,
    },
  });

  return items.map((item) => {
    const resolved = resolveExerciseClassification(item);
    return {
      id: item.id,
      slug: item.slug,
      name: item.name,
      muscleGroup: item.muscleGroup,
      movementPattern: resolved.movementPattern,
      exerciseTier: resolved.exerciseTier,
      equipment: resolved.equipment,
      defaultWeightKg: item.defaultWeightKg,
      imageUrl: item.imageUrl,
      animationUrl: item.animationUrl,
      sortOrder: item.sortOrder,
    };
  });
}

function parseSnapshotDaysJson(raw: unknown): GenerationDaysJsonItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const dayOfWeek = Number(obj.dayOfWeek);
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) return null;
      const catalogItemIds = Array.isArray(obj.catalogItemIds)
        ? obj.catalogItemIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : [];
      return {
        dayOfWeek,
        title: typeof obj.title === "string" ? obj.title : "",
        isRestDay: Boolean(obj.isRestDay),
        catalogItemIds,
      };
    })
    .filter((item): item is GenerationDaysJsonItem => item !== null);
}

export async function getUserLatestWeightByCatalogId(userId: string): Promise<Map<string, number>> {
  const [recentSetLogs, userExercises] = await Promise.all([
    prisma.workoutExerciseLog.findMany({
      where: {
        workoutLog: { userId },
        catalogItemId: { not: null },
        setLogs: { some: { actualWeightKg: { not: null } } },
      },
      orderBy: [{ workoutLog: { workoutDate: "desc" } }, { updatedAt: "desc" }],
      take: 200,
      select: {
        catalogItemId: true,
        setLogs: {
          where: { actualWeightKg: { not: null } },
          orderBy: { setIndex: "desc" },
          take: 1,
          select: { actualWeightKg: true },
        },
      },
    }),
    prisma.exercise.findMany({
      where: { userId, catalogItemId: { not: null }, currentWeightKg: { not: null } },
      select: { catalogItemId: true, currentWeightKg: true },
    }),
  ]);

  const weightMap = new Map<string, number>();

  for (const item of userExercises) {
    if (item.catalogItemId && typeof item.currentWeightKg === "number") {
      weightMap.set(item.catalogItemId, item.currentWeightKg);
    }
  }

  for (const log of recentSetLogs) {
    if (!log.catalogItemId || weightMap.has(log.catalogItemId)) {
      continue;
    }
    const weight = log.setLogs[0]?.actualWeightKg;
    if (typeof weight === "number") {
      weightMap.set(log.catalogItemId, weight);
    }
  }

  return weightMap;
}

export async function getUserRotationContext(userId: string, now: Date, timeZone: string) {
  const currentWeekKey = getIsoWeekKeyInTimeZone(now, timeZone);
  const lookbackStart = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);

  const [plansRows, configRow, catalog, generations, recentLogs, userHistoryWeightByCatalogId] = await Promise.all([
    prisma.userWorkoutPlan.findMany({
      where: { userId },
      orderBy: [{ rotationOrder: "asc" }, { createdAt: "asc" }],
      include: {
        days: {
          orderBy: { dayOfWeek: "asc" },
          include: {
            exercises: {
              orderBy: { orderIndex: "asc" },
              include: { sets: { orderBy: { setIndex: "asc" } } },
            },
          },
        },
      },
    }),
    prisma.userRotationConfig.findUnique({ where: { userId } }),
    getClassifiedActiveCatalog(),
    prisma.weeklyScheduleGeneration.findMany({
      where: { userId },
      orderBy: { weekKey: "desc" },
      take: 4,
    }),
    prisma.workoutLog.findMany({
      where: { userId, workoutDate: { gte: lookbackStart } },
      orderBy: { workoutDate: "desc" },
      select: {
        workoutDate: true,
        dayOfWeek: true,
        title: true,
        exerciseLogs: {
          orderBy: { orderIndex: "asc" },
          select: { catalogItemId: true },
        },
      },
    }),
    getUserLatestWeightByCatalogId(userId),
  ]);

  const plans: UserPlanNode[] = plansRows.map((plan) => ({
    id: plan.id,
    name: plan.name,
    isActiveInRotation: plan.isActiveInRotation,
    rotationOrder: plan.rotationOrder,
    days: plan.days.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      title: day.title,
      isRestDay: day.isRestDay,
      exercises: day.exercises.map((exercise) => ({
        catalogItemId: exercise.catalogItemId,
        orderIndex: exercise.orderIndex,
        isPinned: exercise.isPinned,
        note: exercise.note,
        sets: exercise.sets.map((set) => ({
          setIndex: set.setIndex,
          intensityPercent: set.intensityPercent,
          targetReps: set.targetReps,
          targetWeightKg: set.targetWeightKg,
        })),
      })),
    })),
  }));

  const snapshotsByWeek = new Map<string, WeekHistorySnapshot>();
  for (const gen of generations) {
    snapshotsByWeek.set(gen.weekKey, {
      weekKey: gen.weekKey,
      sourcePlanId: gen.sourcePlanId,
      days: parseSnapshotDaysJson(gen.daysJson),
    });
  }

  for (const log of recentLogs) {
    const dateKey = getDateKeyInTimeZone(log.workoutDate, timeZone);
    const wk = getIsoWeekKeyFromDateKey(dateKey);
    if (wk === currentWeekKey || snapshotsByWeek.has(wk)) {
      continue;
    }

    const existing = snapshotsByWeek.get(wk) ?? { weekKey: wk, sourcePlanId: null, days: [] };
    const logIds = log.exerciseLogs.map((e) => e.catalogItemId).filter((id): id is string => Boolean(id));
    if (logIds.length > 0 && !existing.days.some((d) => d.dayOfWeek === log.dayOfWeek)) {
      existing.days.push({
        dayOfWeek: log.dayOfWeek,
        title: log.title || "",
        isRestDay: false,
        catalogItemIds: logIds,
      });
    }
    snapshotsByWeek.set(wk, existing);
  }

  const recentWeeks = Array.from(snapshotsByWeek.values()).sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  return {
    currentWeekKey,
    plans,
    plansRows,
    config: toRotationConfigInput(userId, configRow),
    configRow,
    catalog,
    recentWeeks,
    userHistoryWeightByCatalogId,
  };
}

export async function hasStartedTodayWorkoutLog(userId: string, now: Date, timeZone: string): Promise<boolean> {
  const todayKey = getDateKeyInTimeZone(now, timeZone);
  const logs = await prisma.workoutLog.findMany({
    where: { userId, workoutDate: getWorkoutLogLookupWindow(now, timeZone) },
    select: {
      workoutDate: true,
      exerciseLogs: {
        select: {
          setLogs: {
            where: { isCompleted: true },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });

  const todayLog = logs.find((log) => getDateKeyInTimeZone(log.workoutDate, timeZone) === todayKey);
  if (!todayLog) {
    return false;
  }

  return todayLog.exerciseLogs.some((ex) => ex.setLogs.length > 0);
}

export async function materializeGeneratedWeekToWorkoutDays(
  userId: string,
  generated: GeneratedWeekResult,
  {
    now,
    timeZone,
    protectStartedToday = true,
    shuffleSeed,
  }: {
    now: Date;
    timeZone: string;
    protectStartedToday?: boolean;
    shuffleSeed: number;
  },
) {
  let protectedDayOfWeek: number | null = null;
  if (protectStartedToday && (await hasStartedTodayWorkoutLog(userId, now, timeZone))) {
    const effective = await getEffectiveTrainingDay(userId, now, timeZone);
    protectedDayOfWeek = effective.dayOfWeek;
  }

  const daysJson: GenerationDaysJsonItem[] = generated.days.map((day) => ({
    dayOfWeek: day.dayOfWeek,
    title: day.title,
    isRestDay: day.isRestDay,
    catalogItemIds: day.exercises.map((exercise) => exercise.catalogItemId),
  }));

  await prisma.$transaction(
    async (tx) => {
      await tx.workoutDay.createMany({
        data: WORKOUT_DAY_CONFIG.map((day) => ({
          userId,
          dayOfWeek: day.dayOfWeek,
          title: day.title,
          isRestDay: true,
        })),
        skipDuplicates: true,
      });

      const existingDays = await tx.workoutDay.findMany({
        where: { userId },
        select: { id: true, dayOfWeek: true },
      });
      const dayIdByWeek = new Map(existingDays.map((day) => [day.dayOfWeek, day.id]));

      const writableDayIds = existingDays
        .filter((day) => day.dayOfWeek !== protectedDayOfWeek)
        .map((day) => day.id);

      if (writableDayIds.length > 0) {
        await tx.workoutPlanSet.deleteMany({
          where: { workoutDayExercise: { workoutDayId: { in: writableDayIds } } },
        });
        await tx.workoutDayExercise.deleteMany({
          where: { workoutDayId: { in: writableDayIds } },
        });
      }

      const exerciseRows: Prisma.WorkoutDayExerciseCreateManyInput[] = [];
      const setRows: Prisma.WorkoutPlanSetCreateManyInput[] = [];

      for (const genDay of generated.days) {
        if (genDay.dayOfWeek === protectedDayOfWeek) {
          continue;
        }
        const workoutDayId = dayIdByWeek.get(genDay.dayOfWeek);
        if (!workoutDayId) {
          continue;
        }

        await tx.workoutDay.update({
          where: { id: workoutDayId },
          data: {
            title: genDay.title,
            isRestDay: genDay.isRestDay || genDay.exercises.length === 0,
          },
        });

        if (genDay.isRestDay) {
          continue;
        }

        for (const [orderIndex, exercise] of genDay.exercises.entries()) {
          const workoutDayExerciseId = randomUUID();
          exerciseRows.push({
            id: workoutDayExerciseId,
            workoutDayId,
            catalogItemId: exercise.catalogItemId,
            orderIndex,
            note: exercise.note,
          });

          for (const set of exercise.sets) {
            setRows.push({
              id: randomUUID(),
              workoutDayExerciseId,
              setIndex: set.setIndex,
              intensityPercent: set.intensityPercent,
              targetReps: set.targetReps,
              targetWeightKg: set.targetWeightKg,
            });
          }
        }
      }

      if (exerciseRows.length > 0) {
        await tx.workoutDayExercise.createMany({ data: exerciseRows });
      }
      if (setRows.length > 0) {
        await tx.workoutPlanSet.createMany({ data: setRows });
      }

      await tx.weeklyScheduleGeneration.upsert({
        where: { userId_weekKey: { userId, weekKey: generated.weekKey } },
        create: {
          userId,
          weekKey: generated.weekKey,
          sourcePlanId: generated.sourcePlanId,
          sourcePlanName: generated.sourcePlanName,
          shuffleSeed,
          daysJson,
        },
        update: {
          sourcePlanId: generated.sourcePlanId,
          sourcePlanName: generated.sourcePlanName,
          shuffleSeed,
          daysJson,
        },
      });

      await tx.userRotationConfig.upsert({
        where: { userId },
        create: {
          userId,
          currentWeekKey: generated.weekKey,
          currentPlanId: generated.sourcePlanId,
          weeksOnCurrentPlan: generated.nextWeeksOnCurrentPlan,
          rotationCursor: generated.nextCursor,
          shuffleSeed,
        },
        update: {
          currentWeekKey: generated.weekKey,
          currentPlanId: generated.sourcePlanId,
          weeksOnCurrentPlan: generated.nextWeeksOnCurrentPlan,
          rotationCursor: generated.nextCursor,
          shuffleSeed,
        },
      });
    },
    { timeout: 30_000 },
  );
}

export async function ensureAutoWeeklySchedule(userId: string, now: Date, timeZone: string): Promise<boolean> {
  try {
    const configRow = await prisma.userRotationConfig.findUnique({
      where: { userId },
      select: {
        mode: true,
        autoRotateWeekly: true,
        currentWeekKey: true,
      },
    });

    if (!configRow || configRow.mode === "STATIC" || !configRow.autoRotateWeekly) {
      return false;
    }

    const currentWeekKey = getIsoWeekKeyInTimeZone(now, timeZone);
    if (configRow.currentWeekKey === currentWeekKey) {
      return false;
    }

    await bootstrapUserWorkoutPlansIfNeeded(userId);
    const context = await getUserRotationContext(userId, now, timeZone);
    if (context.plans.length === 0) {
      return false;
    }

    const generated = generateWeeklySchedule({
      weekKey: currentWeekKey,
      plans: context.plans,
      catalog: context.catalog,
      config: { ...context.config, shuffleSeed: 0 },
      recentWeeks: context.recentWeeks,
      userHistoryWeightByCatalogId: context.userHistoryWeightByCatalogId,
      advancePlan: true,
    });

    await materializeGeneratedWeekToWorkoutDays(userId, generated, {
      now,
      timeZone,
      protectStartedToday: true,
      shuffleSeed: 0,
    });

    return true;
  } catch (error) {
    console.error("[auto-weekly-schedule] skipped due to error:", error);
    return false;
  }
}

export async function buildTwoWeekPreview(userId: string, now: Date, timeZone: string) {
  const context = await getUserRotationContext(userId, now, timeZone);
  const thisWeekKey = context.currentWeekKey;
  const nextWeekKey = getNextIsoWeekKey(thisWeekKey);

  const thisWeek = generateWeeklySchedule({
    weekKey: thisWeekKey,
    plans: context.plans,
    catalog: context.catalog,
    config: context.config,
    recentWeeks: context.recentWeeks,
    userHistoryWeightByCatalogId: context.userHistoryWeightByCatalogId,
    advancePlan: false,
  });

  const thisWeekSnapshot: WeekHistorySnapshot = {
    weekKey: thisWeekKey,
    sourcePlanId: thisWeek.sourcePlanId,
    days: thisWeek.days.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      title: day.title,
      isRestDay: day.isRestDay,
      catalogItemIds: day.exercises.map((exercise) => exercise.catalogItemId),
    })),
  };

  const nextWeekConfig: RotationConfigInput = {
    ...context.config,
    currentPlanId: thisWeek.sourcePlanId,
    weeksOnCurrentPlan: thisWeek.nextWeeksOnCurrentPlan,
    rotationCursor: thisWeek.nextCursor,
    shuffleSeed: 0,
  };

  const nextWeek = generateWeeklySchedule({
    weekKey: nextWeekKey,
    plans: context.plans,
    catalog: context.catalog,
    config: nextWeekConfig,
    recentWeeks: [thisWeekSnapshot, ...context.recentWeeks.filter((w) => w.weekKey !== thisWeekKey)],
    userHistoryWeightByCatalogId: context.userHistoryWeightByCatalogId,
    advancePlan: true,
  });

  return {
    context,
    thisWeek,
    nextWeek,
    dayOrder: DAY_ORDER,
  };
}
