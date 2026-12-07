"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getDateKeyInTimeZone, getIsoWeekKeyInTimeZone, getWorkoutLogLookupWindow } from "@/lib/date";
import { getEffectiveTrainingDay } from "@/lib/day-override";
import { buildDefaultPlanSets } from "@/lib/workout";
import { WORKOUT_DAY_CONFIG } from "@/lib/workout-template-sync-core";
import { generateWeeklySchedule } from "@/lib/schedule-rotation-engine";
import {
  bootstrapUserWorkoutPlansIfNeeded,
  getUserLatestWeightByCatalogId,
  getUserRotationContext,
  materializeGeneratedWeekToWorkoutDays,
  type GenerationDaysJsonItem,
} from "@/lib/user-plans";

function revalidateScheduleRoutes(planId?: string) {
  revalidatePath("/schedule");
  revalidatePath("/schedule/plans");
  revalidatePath("/schedule/templates");
  revalidatePath("/today");
  if (planId) {
    revalidatePath(`/schedule/plans/${planId}`);
  }
}

export async function addTemplateToUserPlansAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const templateId = String(formData.get("templateId") || "").trim();
  if (!templateId) {
    redirect("/schedule/templates");
  }

  await bootstrapUserWorkoutPlansIfNeeded(user.id);

  const [template, existingPlansCount] = await Promise.all([
    prisma.workoutTemplate.findFirst({
      where: { id: templateId, isActive: true },
      include: {
        days: {
          orderBy: { dayOfWeek: "asc" },
          include: {
            exercises: {
              orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
              include: {
                catalogItem: { select: { defaultWeightKg: true } },
                sets: { orderBy: { setIndex: "asc" } },
              },
            },
          },
        },
      },
    }),
    prisma.userWorkoutPlan.count({ where: { userId: user.id } }),
  ]);

  if (!template) {
    redirect("/schedule/templates");
  }

  const templateDaysByWeek = new Map(template.days.map((day) => [day.dayOfWeek, day]));

  const created = await prisma.userWorkoutPlan.create({
    data: {
      userId: user.id,
      name: template.name,
      description: template.description,
      sourceTemplateId: template.id,
      isActiveInRotation: true,
      rotationOrder: existingPlansCount,
      days: {
        create: WORKOUT_DAY_CONFIG.map((cfg) => {
          const day = templateDaysByWeek.get(cfg.dayOfWeek);
          const isRestDay = day ? day.isRestDay || day.exercises.length === 0 : true;
          return {
            dayOfWeek: cfg.dayOfWeek,
            title: day?.title || cfg.title,
            isRestDay,
            exercises: {
              create: isRestDay
                ? []
                : (day?.exercises ?? []).map((exercise, orderIndex) => ({
                    catalogItemId: exercise.catalogItemId,
                    orderIndex,
                    isPinned: false,
                    note: exercise.note,
                    sets: {
                      create:
                        exercise.sets.length > 0
                          ? exercise.sets.map((set) => ({
                              setIndex: set.setIndex,
                              intensityPercent: set.intensityPercent,
                              targetReps: set.targetReps,
                              targetWeightKg: set.targetWeightKg,
                            }))
                          : buildDefaultPlanSets(exercise.catalogItem.defaultWeightKg ?? null),
                    },
                  })),
            },
          };
        }),
      },
    },
    select: { id: true },
  });

  revalidateScheduleRoutes(created.id);
  redirect("/schedule/plans?added=1");
}

export async function createBlankUserPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const name = String(formData.get("name") || "").trim().slice(0, 120) || "Lịch tập mới";
  const description = String(formData.get("description") || "").trim().slice(0, 500) || null;

  await bootstrapUserWorkoutPlansIfNeeded(user.id);
  const count = await prisma.userWorkoutPlan.count({ where: { userId: user.id } });

  const created = await prisma.userWorkoutPlan.create({
    data: {
      userId: user.id,
      name,
      description,
      isActiveInRotation: true,
      rotationOrder: count,
      days: {
        create: WORKOUT_DAY_CONFIG.map((day) => ({
          dayOfWeek: day.dayOfWeek,
          title: day.title,
          isRestDay: true,
        })),
      },
    },
    select: { id: true },
  });

  revalidateScheduleRoutes(created.id);
  redirect(`/schedule/plans/${created.id}`);
}

export async function duplicateUserPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");

  const source = await prisma.userWorkoutPlan.findFirst({
    where: { id: planId, userId: user.id },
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
  });

  if (!source) {
    redirect("/schedule/plans");
  }

  const count = await prisma.userWorkoutPlan.count({ where: { userId: user.id } });
  const created = await prisma.userWorkoutPlan.create({
    data: {
      userId: user.id,
      name: `${source.name} (Bản sao)`.slice(0, 120),
      description: source.description,
      sourceTemplateId: source.sourceTemplateId,
      isActiveInRotation: true,
      rotationOrder: count,
      days: {
        create: source.days.map((day) => ({
          dayOfWeek: day.dayOfWeek,
          title: day.title,
          isRestDay: day.isRestDay,
          exercises: {
            create: day.exercises.map((exercise) => ({
              catalogItemId: exercise.catalogItemId,
              orderIndex: exercise.orderIndex,
              isPinned: exercise.isPinned,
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
        })),
      },
    },
    select: { id: true },
  });

  revalidateScheduleRoutes(created.id);
  redirect("/schedule/plans?duplicated=1");
}

export async function deleteUserPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");

  const deleted = await prisma.userWorkoutPlan.deleteMany({
    where: { id: planId, userId: user.id },
  });

  if (deleted.count > 0) {
    await prisma.userRotationConfig.updateMany({
      where: { userId: user.id, currentPlanId: planId },
      data: { currentPlanId: null, weeksOnCurrentPlan: 0 },
    });
  }

  revalidateScheduleRoutes();
  redirect("/schedule/plans?deleted=1");
}

export async function toggleUserPlanActiveAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");

  const plan = await prisma.userWorkoutPlan.findFirst({
    where: { id: planId, userId: user.id },
    select: { id: true, isActiveInRotation: true },
  });

  if (!plan) {
    return;
  }

  await prisma.userWorkoutPlan.update({
    where: { id: plan.id },
    data: { isActiveInRotation: !plan.isActiveInRotation },
  });

  revalidateScheduleRoutes(plan.id);
}

export async function moveUserPlanOrderAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");
  const direction = String(formData.get("direction") || "");

  const plans = await prisma.userWorkoutPlan.findMany({
    where: { userId: user.id },
    orderBy: [{ rotationOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, rotationOrder: true },
  });

  const idx = plans.findIndex((p) => p.id === planId);
  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || targetIdx < 0 || targetIdx >= plans.length) {
    return;
  }

  const reordered = [...plans];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  await prisma.$transaction(
    reordered.map((plan, orderIndex) =>
      prisma.userWorkoutPlan.update({
        where: { id: plan.id },
        data: { rotationOrder: orderIndex },
      }),
    ),
  );

  revalidateScheduleRoutes();
}

export async function updateUserPlanMetaAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");
  const name = String(formData.get("name") || "").trim().slice(0, 120);
  const description = String(formData.get("description") || "").trim().slice(0, 500) || null;

  if (!planId || !name) {
    return;
  }

  await prisma.userWorkoutPlan.updateMany({
    where: { id: planId, userId: user.id },
    data: { name, description },
  });

  revalidateScheduleRoutes(planId);
}

export async function updateUserPlanDayAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");
  const dayOfWeek = Number(formData.get("dayOfWeek"));
  const title = String(formData.get("title") || "").trim().slice(0, 120);
  const isRestDay = formData.get("isRestDay") === "on";

  if (!planId || !title || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return;
  }

  const plan = await prisma.userWorkoutPlan.findFirst({
    where: { id: planId, userId: user.id },
    select: { id: true },
  });
  if (!plan) {
    return;
  }

  await prisma.userWorkoutPlanDay.update({
    where: { planId_dayOfWeek: { planId: plan.id, dayOfWeek } },
    data: { title, isRestDay },
  });

  revalidateScheduleRoutes(planId);
}

export async function addCatalogItemToUserPlanDayAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planId = String(formData.get("planId") || "");
  const dayOfWeek = Number(formData.get("dayOfWeek"));
  const catalogItemIds = Array.from(
    new Set(
      formData
        .getAll("catalogItemIds")
        .map((v) => String(v).trim())
        .filter(Boolean),
    ),
  );

  if (!planId || catalogItemIds.length === 0 || !Number.isInteger(dayOfWeek)) {
    return;
  }

  const planDay = await prisma.userWorkoutPlanDay.findFirst({
    where: { planId, dayOfWeek, plan: { userId: user.id } },
    include: { exercises: { orderBy: { orderIndex: "asc" } } },
  });

  if (!planDay) {
    return;
  }

  const existingIds = new Set(planDay.exercises.map((e) => e.catalogItemId));
  const allowedIds = catalogItemIds.filter((id) => !existingIds.has(id));
  if (allowedIds.length === 0) {
    return;
  }

  const catalogItems = await prisma.exerciseCatalogItem.findMany({
    where: { id: { in: allowedIds }, isActive: true },
  });
  const byId = new Map(catalogItems.map((c) => [c.id, c]));
  const orderedItems = allowedIds.map((id) => byId.get(id)).filter((v): v is NonNullable<typeof v> => Boolean(v));
  if (orderedItems.length === 0) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    if (planDay.isRestDay) {
      await tx.userWorkoutPlanDay.update({ where: { id: planDay.id }, data: { isRestDay: false } });
    }

    for (const [index, item] of orderedItems.entries()) {
      await tx.userWorkoutPlanExercise.create({
        data: {
          planDayId: planDay.id,
          catalogItemId: item.id,
          orderIndex: planDay.exercises.length + index,
          isPinned: false,
          sets: {
            create: buildDefaultPlanSets(item.defaultWeightKg ?? null),
          },
        },
      });
    }
  });

  revalidateScheduleRoutes(planId);
}

export async function removeUserPlanExerciseAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planExerciseId = String(formData.get("planExerciseId") || "");

  const existing = await prisma.userWorkoutPlanExercise.findFirst({
    where: { id: planExerciseId, planDay: { plan: { userId: user.id } } },
    select: { id: true, planDayId: true, planDay: { select: { planId: true } } },
  });

  if (!existing) {
    return;
  }

  await prisma.userWorkoutPlanExercise.delete({ where: { id: existing.id } });

  const remaining = await prisma.userWorkoutPlanExercise.findMany({
    where: { planDayId: existing.planDayId },
    orderBy: { orderIndex: "asc" },
    select: { id: true },
  });

  await prisma.$transaction(
    remaining.map((ex, orderIndex) =>
      prisma.userWorkoutPlanExercise.update({
        where: { id: ex.id },
        data: { orderIndex },
      }),
    ),
  );

  revalidateScheduleRoutes(existing.planDay.planId);
}

export async function moveUserPlanExerciseAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planExerciseId = String(formData.get("planExerciseId") || "");
  const direction = String(formData.get("direction") || "");

  const current = await prisma.userWorkoutPlanExercise.findFirst({
    where: { id: planExerciseId, planDay: { plan: { userId: user.id } } },
    select: { id: true, planDayId: true, orderIndex: true, planDay: { select: { planId: true } } },
  });

  if (!current) {
    return;
  }

  const sibling = await prisma.userWorkoutPlanExercise.findFirst({
    where: {
      planDayId: current.planDayId,
      orderIndex: direction === "up" ? current.orderIndex - 1 : current.orderIndex + 1,
    },
    select: { id: true, orderIndex: true },
  });

  if (!sibling) {
    return;
  }

  await prisma.$transaction([
    prisma.userWorkoutPlanExercise.update({ where: { id: current.id }, data: { orderIndex: sibling.orderIndex } }),
    prisma.userWorkoutPlanExercise.update({ where: { id: sibling.id }, data: { orderIndex: current.orderIndex } }),
  ]);

  revalidateScheduleRoutes(current.planDay.planId);
}

export async function toggleUserPlanExercisePinAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const planExerciseId = String(formData.get("planExerciseId") || "");

  const current = await prisma.userWorkoutPlanExercise.findFirst({
    where: { id: planExerciseId, planDay: { plan: { userId: user.id } } },
    select: { id: true, isPinned: true, planDay: { select: { planId: true } } },
  });

  if (!current) {
    return;
  }

  await prisma.userWorkoutPlanExercise.update({
    where: { id: current.id },
    data: { isPinned: !current.isPinned },
  });

  revalidateScheduleRoutes(current.planDay.planId);
}

export async function saveRotationConfigAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const timeZone = user.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();

  const mode = String(formData.get("mode") || "STATIC");
  const planOrderMode = String(formData.get("planOrderMode") || "SEQUENTIAL");
  const weeksPerPlan = Math.max(1, Math.min(4, Math.floor(Number(formData.get("weeksPerPlan")) || 1)));
  const exerciseSource = String(formData.get("exerciseSource") || "PLANS_THEN_CATALOG");
  const variationIntensity = String(formData.get("variationIntensity") || "BALANCED");
  const avoidSameWeekDuplicates = formData.get("avoidSameWeekDuplicates") === "on";
  const avoidLastWeekSameDay = formData.get("avoidLastWeekSameDay") === "on";
  const allowDayShuffle = formData.get("allowDayShuffle") === "on";
  const autoRotateWeekly = formData.get("autoRotateWeekly") === "on";
  const applyNow = String(formData.get("applyNow") || "") === "1";

  await prisma.userRotationConfig.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      mode,
      planOrderMode,
      weeksPerPlan,
      exerciseSource,
      variationIntensity,
      avoidSameWeekDuplicates,
      avoidLastWeekSameDay,
      allowDayShuffle,
      autoRotateWeekly,
    },
    update: {
      mode,
      planOrderMode,
      weeksPerPlan,
      exerciseSource,
      variationIntensity,
      avoidSameWeekDuplicates,
      avoidLastWeekSameDay,
      allowDayShuffle,
      autoRotateWeekly,
    },
  });

  if (applyNow && mode !== "STATIC") {
    await bootstrapUserWorkoutPlansIfNeeded(user.id);
    const context = await getUserRotationContext(user.id, now, timeZone);
    if (context.plans.length > 0) {
      const generated = generateWeeklySchedule({
        weekKey: context.currentWeekKey,
        plans: context.plans,
        catalog: context.catalog,
        config: context.config,
        recentWeeks: context.recentWeeks,
        userHistoryWeightByCatalogId: context.userHistoryWeightByCatalogId,
        advancePlan: false,
      });

      await materializeGeneratedWeekToWorkoutDays(user.id, generated, {
        now,
        timeZone,
        protectStartedToday: true,
        shuffleSeed: context.config.shuffleSeed,
      });
    }
  }

  revalidateScheduleRoutes();
  redirect(`/schedule/plans?saved=${applyNow ? "applied" : "1"}`);
}

export async function rerollCurrentWeekScheduleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const timeZone = user.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();
  const returnTo = String(formData.get("returnTo") || "/schedule/plans");

  await bootstrapUserWorkoutPlansIfNeeded(user.id);
  const context = await getUserRotationContext(user.id, now, timeZone);

  if (context.plans.length === 0) {
    redirect("/schedule/plans");
  }

  const nextSeed = (context.config.shuffleSeed ?? 0) + 1;
  const effectiveMode = context.config.mode === "STATIC" ? "EXERCISE_ROTATION" : context.config.mode;
  const generated = generateWeeklySchedule({
    weekKey: context.currentWeekKey,
    plans: context.plans,
    catalog: context.catalog,
    config: { ...context.config, mode: effectiveMode, shuffleSeed: nextSeed },
    recentWeeks: context.recentWeeks,
    userHistoryWeightByCatalogId: context.userHistoryWeightByCatalogId,
    advancePlan: false,
  });

  await materializeGeneratedWeekToWorkoutDays(user.id, generated, {
    now,
    timeZone,
    protectStartedToday: true,
    shuffleSeed: nextSeed,
  });

  revalidateScheduleRoutes();
  const safeTarget = returnTo === "/schedule" ? "/schedule?rerolled=1" : "/schedule/plans?rerolled=1";
  redirect(safeTarget);
}

export async function swapScheduleExerciseAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const timeZone = user.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();
  const workoutDayExerciseId = String(formData.get("workoutDayExerciseId") || "");
  const newCatalogItemId = String(formData.get("newCatalogItemId") || "");

  if (!workoutDayExerciseId || !newCatalogItemId) {
    redirect("/schedule");
  }

  const [currentExercise, newCatalogItem] = await Promise.all([
    prisma.workoutDayExercise.findFirst({
      where: { id: workoutDayExerciseId, workoutDay: { userId: user.id } },
      include: {
        workoutDay: {
          include: { exercises: { select: { id: true, catalogItemId: true } } },
        },
        sets: { orderBy: { setIndex: "asc" } },
      },
    }),
    prisma.exerciseCatalogItem.findFirst({
      where: { id: newCatalogItemId, isActive: true },
      select: { id: true, defaultWeightKg: true },
    }),
  ]);

  if (!currentExercise || !newCatalogItem) {
    redirect("/schedule");
  }

  const dayOfWeek = currentExercise.workoutDay.dayOfWeek;
  if (currentExercise.workoutDay.exercises.some((ex) => ex.catalogItemId === newCatalogItem.id)) {
    redirect(`/schedule?day=${dayOfWeek}`);
  }

  const effectiveToday = await getEffectiveTrainingDay(user.id, now, timeZone);
  if (effectiveToday.dayOfWeek === dayOfWeek) {
    const todayKey = getDateKeyInTimeZone(now, timeZone);
    const logs = await prisma.workoutLog.findMany({
      where: { userId: user.id, workoutDate: getWorkoutLogLookupWindow(now, timeZone) },
      select: {
        id: true,
        workoutDate: true,
        exerciseLogs: {
          where: {
            catalogItemId: currentExercise.catalogItemId,
            orderIndex: currentExercise.orderIndex,
          },
          select: {
            id: true,
            setLogs: { where: { isCompleted: true }, select: { id: true }, take: 1 },
          },
        },
      },
    });
    const todayLog = logs.find((l) => getDateKeyInTimeZone(l.workoutDate, timeZone) === todayKey);
    const matchingExerciseLog = todayLog?.exerciseLogs[0];

    if (matchingExerciseLog && matchingExerciseLog.setLogs.length > 0) {
      redirect(`/schedule?day=${dayOfWeek}&error=exercise-started`);
    }

    if (matchingExerciseLog) {
      await prisma.workoutExerciseLog.delete({ where: { id: matchingExerciseLog.id } });
    }
  }

  const weightMap = await getUserLatestWeightByCatalogId(user.id);
  const resolvedWeight = weightMap.get(newCatalogItem.id) ?? newCatalogItem.defaultWeightKg ?? null;

  await prisma.$transaction([
    prisma.workoutDayExercise.update({
      where: { id: currentExercise.id },
      data: { catalogItemId: newCatalogItem.id },
    }),
    prisma.workoutPlanSet.updateMany({
      where: { workoutDayExerciseId: currentExercise.id },
      data: { targetWeightKg: resolvedWeight },
    }),
  ]);

  // Keep WeeklyScheduleGeneration snapshot in sync for current week
  const weekKey = getIsoWeekKeyInTimeZone(now, timeZone);
  const gen = await prisma.weeklyScheduleGeneration.findUnique({
    where: { userId_weekKey: { userId: user.id, weekKey } },
    select: { id: true, daysJson: true },
  });

  if (gen && Array.isArray(gen.daysJson)) {
    const updatedDay = await prisma.workoutDay.findUnique({
      where: { id: currentExercise.workoutDayId },
      include: { exercises: { orderBy: { orderIndex: "asc" }, select: { catalogItemId: true } } },
    });
    if (updatedDay) {
      const nextDaysJson = (gen.daysJson as GenerationDaysJsonItem[]).map((item) =>
        item.dayOfWeek === dayOfWeek
          ? { ...item, catalogItemIds: updatedDay.exercises.map((ex) => ex.catalogItemId) }
          : item,
      );
      await prisma.weeklyScheduleGeneration.update({
        where: { id: gen.id },
        data: { daysJson: nextDaysJson },
      });
    }
  }

  revalidateScheduleRoutes();
  redirect(`/schedule?day=${dayOfWeek}&swapped=1`);
}
