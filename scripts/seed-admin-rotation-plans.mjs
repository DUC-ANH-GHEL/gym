import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import { resolveExerciseClassification } from "../src/lib/exercise-classification.ts";
import { generateWeeklySchedule } from "../src/lib/schedule-rotation-engine.ts";

const prisma = new PrismaClient();
const plansOnly = process.argv.includes("--plans-only");

function getDateKeyInTimeZone(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getIsoWeekKeyFromDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const isoDay = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - isoDay);
  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNumber = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${isoYear}-W${String(weekNumber).padStart(2, "0")}`;
}

function getIsoWeekKeyInTimeZone(date, timeZone) {
  return getIsoWeekKeyFromDateKey(getDateKeyInTimeZone(date, timeZone));
}

function getNextIsoWeekKey(weekKey) {
  const match = weekKey.match(/^(\d{4})-W(\d{2})$/);
  if (!match) return weekKey;
  const isoYear = Number(match[1]);
  const weekNumber = Number(match[2]);
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const monday = new Date(jan4.getTime());
  monday.setUTCDate(jan4.getUTCDate() - (jan4IsoDay - 1) + weekNumber * 7);
  return getIsoWeekKeyFromDateKey(monday.toISOString().slice(0, 10));
}

function makeSets(count, reps, defaultWeightKg) {
  const intensities = [70, 80, 90, 90];
  return Array.from({ length: count }, (_, setIndex) => ({
    setIndex,
    intensityPercent: intensities[Math.min(setIndex, intensities.length - 1)],
    targetReps: reps,
    targetWeightKg: defaultWeightKg ?? null,
  }));
}

function ex(slug, setsCount, reps, isPinned = false) {
  return { slug, setsCount, reps, isPinned };
}

const CURATED_PLANS = [
  {
    name: "Tuần A · PPL Machine & Cable (6 buổi)",
    description:
      "Lịch 6 buổi Push/Pull/Legs chuẩn sinh cơ học cho máy & cáp, bảo vệ cột sống thắt lưng, tách rõ Đùi trước & Đùi sau.",
    sourceTemplateId: "cmwdasryu0004if0895wo2bpy",
    isActiveInRotation: true,
    days: [
      {
        dayOfWeek: 1,
        title: "Thứ 2 - PUSH A (Ngực trên - Vai - Tay sau)",
        isRestDay: false,
        exercises: [
          ex("incline-dumbbell-press", 4, 10),
          ex("machine-chest-press", 3, 12),
          ex("pec-deck-fly", 3, 12),
          ex("machine-shoulder-press", 3, 12),
          ex("single-arm-cable-lateral-raise", 4, 15),
          ex("cable-overhead-triceps-extension", 3, 12),
          ex("rope-triceps-pushdown", 3, 12),
        ],
      },
      {
        dayOfWeek: 2,
        title: "Thứ 3 - PULL A (Độ rộng Xô & Lưng trên)",
        isRestDay: false,
        exercises: [
          ex("lat-pulldown", 4, 10),
          ex("lever-seated-row", 4, 10),
          ex("straight-arm-lat-pulldown", 3, 12),
          ex("face-pull", 4, 15),
          ex("incline-dumbbell-curl", 3, 12),
          ex("hammer-curl", 3, 12),
        ],
      },
      {
        dayOfWeek: 3,
        title: "Thứ 4 - LEGS A (Đùi trước & Gập gối)",
        isRestDay: false,
        exercises: [
          ex("sled-full-hack-squat", 4, 10),
          ex("leg-press", 3, 12),
          ex("leg-extension", 3, 15),
          ex("lying-leg-curl", 4, 12),
          ex("hip-abduction-machine", 3, 15),
          ex("standing-calf-raise", 4, 15),
          ex("pallof-press", 3, 12),
        ],
      },
      {
        dayOfWeek: 4,
        title: "Thứ 5 - PUSH B (Ngực giữa & Cáp - Vai - Tay sau)",
        isRestDay: false,
        exercises: [
          ex("incline-machine-chest-press", 4, 10),
          ex("flat-dumbbell-press", 3, 12),
          ex("low-to-high-cable-fly", 3, 12),
          ex("dumbbell-shoulder-press", 3, 12),
          ex("lateral-raise", 4, 15),
          ex("one-arm-cable-triceps-extension", 3, 12),
          ex("single-arm-cable-triceps-kickback", 3, 12),
        ],
      },
      {
        dayOfWeek: 5,
        title: "Thứ 6 - PULL B (Độ dày Lưng giữa & Kéo hẹp)",
        isRestDay: false,
        exercises: [
          ex("neutral-grip-lat-pulldown", 4, 10),
          ex("seated-cable-row", 4, 10),
          ex("reverse-pec-deck", 3, 15),
          ex("dumbbell-shrug", 3, 12),
          ex("preacher-curl", 3, 12),
          ex("cable-curl", 3, 12),
        ],
      },
      {
        dayOfWeek: 6,
        title: "Thứ 7 - LEGS B (Mông - Đùi sau cáp & Bắp chân)",
        isRestDay: false,
        exercises: [
          ex("reverse-v-squat", 4, 12),
          ex("bulgarian-split-squat", 3, 10),
          ex("cable-pull-through", 4, 12),
          ex("hip-thrust", 4, 12),
          ex("hip-adduction-machine", 3, 15),
          ex("seated-calf-raise", 4, 15),
          ex("decline-crunch", 4, 12),
        ],
      },
      {
        dayOfWeek: 0,
        title: "Chủ nhật - Nghỉ ngơi & Phục hồi",
        isRestDay: true,
        exercises: [],
      },
    ],
  },
  {
    name: "Tuần B · Arnold Split Ngực-Lưng / Chân / Vai-Tay (6 buổi)",
    description:
      "Đổi kiểu chia hoàn toàn sang Arnold Split: Ngực+Lưng đối kháng (T2/T5) – Chân (T3/T6) – Vai+Tay bơm máu (T4/T7), siêu đã và khác hẳn PPL.",
    sourceTemplateId: null,
    isActiveInRotation: true,
    days: [
      {
        dayOfWeek: 1,
        title: "Thứ 2 - NGỰC + LƯNG A (Đối kháng dày & rộng)",
        isRestDay: false,
        exercises: [
          ex("incline-machine-chest-press", 4, 10),
          ex("reverse-grip-lat-pulldown-2", 4, 10),
          ex("dumbbell-bench-press", 3, 10),
          ex("chest-supported-row", 4, 10),
          ex("cable-crossover", 3, 12),
          ex("straight-arm-pulldown", 3, 12),
        ],
      },
      {
        dayOfWeek: 2,
        title: "Thứ 3 - CHÂN A (Hack Squat & Smith)",
        isRestDay: false,
        exercises: [
          ex("hack-squat", 4, 10),
          ex("smith-machine-squat", 3, 10),
          ex("leg-extension", 3, 15),
          ex("lying-leg-curl", 4, 12),
          ex("hip-adduction-machine", 3, 15),
          ex("leg-press-calf-raise", 4, 15),
          ex("hanging-knee-raise", 3, 15),
        ],
      },
      {
        dayOfWeek: 3,
        title: "Thứ 4 - VAI + TAY A (Arnold Press & Bơm tay)",
        isRestDay: false,
        exercises: [
          ex("arnold-press", 4, 10),
          ex("lateral-raise", 4, 15),
          ex("rear-delt-fly", 4, 15),
          ex("spider-curl", 3, 12),
          ex("overhead-triceps-extension", 3, 12),
          ex("zottman-curl", 3, 12),
          ex("triceps-pushdown", 3, 12),
        ],
      },
      {
        dayOfWeek: 4,
        title: "Thứ 5 - NGỰC + LƯNG B (Dumbbell & Dip đối kháng)",
        isRestDay: false,
        exercises: [
          ex("incline-dumbbell-press", 4, 10),
          ex("assisted-pull-up", 4, 10),
          ex("chest-dip", 3, 10),
          ex("one-arm-dumbbell-row", 4, 10),
          ex("dumbbell-fly", 3, 12),
          ex("face-pull", 4, 15),
        ],
      },
      {
        dayOfWeek: 5,
        title: "Thứ 6 - CHÂN B (Mông Hip Thrust & Lunge)",
        isRestDay: false,
        exercises: [
          ex("goblet-squat", 4, 12),
          ex("walking-lunge", 3, 12),
          ex("hip-thrust", 4, 12),
          ex("cable-pull-through", 4, 12),
          ex("hip-abduction-machine", 3, 15),
          ex("seated-calf-raise", 4, 15),
          ex("pallof-press", 3, 12),
        ],
      },
      {
        dayOfWeek: 6,
        title: "Thứ 7 - VAI + TAY B (Cáp & Cô lập tay)",
        isRestDay: false,
        exercises: [
          ex("shoulder-press", 4, 10),
          ex("single-arm-cable-lateral-raise", 4, 15),
          ex("reverse-pec-deck", 4, 15),
          ex("dumbbell-curl", 3, 12),
          ex("cable-overhead-triceps-extension", 3, 12),
          ex("concentration-curl", 3, 12),
          ex("dumbbell-kickback", 3, 12),
        ],
      },
      {
        dayOfWeek: 0,
        title: "Chủ nhật - Nghỉ ngơi & Phục hồi",
        isRestDay: true,
        exercises: [],
      },
    ],
  },
  {
    name: "Tuần C · Lower / Upper + Vai-Tay (6 buổi · Chân T2 & T5)",
    description:
      "Đảo nhịp tập Chân lên Thứ 2 & Thứ 5, xen giữa là Upper Đẩy/Kéo và chốt tuần bằng buổi Vai-Tay-Cầu vai.",
    sourceTemplateId: null,
    isActiveInRotation: true,
    days: [
      {
        dayOfWeek: 1,
        title: "Thứ 2 - CHÂN A (Đầu tuần bùng nổ đùi trước)",
        isRestDay: false,
        exercises: [
          ex("leg-press", 4, 10),
          ex("reverse-lunge", 3, 12),
          ex("leg-extension", 3, 15),
          ex("lying-leg-curl", 4, 12),
          ex("hip-abduction-machine", 3, 15),
          ex("standing-calf-raise", 4, 15),
          ex("captains-chair-leg-raise", 3, 15),
        ],
      },
      {
        dayOfWeek: 2,
        title: "Thứ 3 - UPPER ĐẨY (Ngực - Vai - Tay sau)",
        isRestDay: false,
        exercises: [
          ex("smith-machine-bench-press", 4, 10),
          ex("decline-dumbbell-press", 3, 10),
          ex("incline-dumbbell-fly", 3, 12),
          ex("dumbbell-shoulder-press", 3, 12),
          ex("upright-row", 3, 12),
          ex("one-arm-cable-triceps-extension", 3, 12),
          ex("bench-dip", 3, 12),
        ],
      },
      {
        dayOfWeek: 3,
        title: "Thứ 4 - UPPER KÉO (Xô - Lưng - Tay trước)",
        isRestDay: false,
        exercises: [
          ex("chin-up", 4, 8),
          ex("seated-cable-row", 4, 10),
          ex("straight-arm-lat-pulldown", 3, 12),
          ex("rear-delt-fly", 4, 15),
          ex("ez-bar-curl", 3, 10),
          ex("reverse-curl", 3, 12),
        ],
      },
      {
        dayOfWeek: 4,
        title: "Thứ 5 - CHÂN B (Mông - Step-up - Đùi sau cáp)",
        isRestDay: false,
        exercises: [
          ex("sled-full-hack-squat", 4, 10),
          ex("step-up", 3, 12),
          ex("glute-bridge", 4, 12),
          ex("cable-pull-through", 4, 12),
          ex("cable-kickback", 3, 15),
          ex("leg-press-calf-raise", 4, 15),
          ex("decline-crunch", 4, 12),
        ],
      },
      {
        dayOfWeek: 5,
        title: "Thứ 6 - UPPER CÂN BẰNG (Ngực trên & Lưng ngang)",
        isRestDay: false,
        exercises: [
          ex("incline-dumbbell-press", 4, 10),
          ex("neutral-grip-lat-pulldown", 4, 10),
          ex("machine-chest-press", 3, 12),
          ex("lever-seated-row", 4, 10),
          ex("cable-fly", 3, 12),
          ex("face-pull", 4, 15),
        ],
      },
      {
        dayOfWeek: 6,
        title: "Thứ 7 - VAI + TAY + CẦU VAI (Finish cuối tuần)",
        isRestDay: false,
        exercises: [
          ex("machine-shoulder-press", 3, 12),
          ex("single-arm-cable-lateral-raise", 4, 15),
          ex("dumbbell-shrug", 3, 12),
          ex("preacher-curl", 3, 12),
          ex("rope-triceps-pushdown", 3, 12),
          ex("hammer-curl", 3, 12),
          ex("single-arm-cable-triceps-kickback", 3, 12),
        ],
      },
      {
        dayOfWeek: 0,
        title: "Chủ nhật - Nghỉ ngơi & Phục hồi",
        isRestDay: true,
        exercises: [],
      },
    ],
  },
];

async function main() {
  const admin = await prisma.user.findUnique({
    where: { email: "admin" },
    include: { gymProfile: true },
  });
  if (!admin) {
    throw new Error("Admin user not found.");
  }

  const timeZone = admin.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();
  const currentWeekKey = getIsoWeekKeyInTimeZone(now, timeZone);

  const catalogRows = await prisma.exerciseCatalogItem.findMany({
    where: { isActive: true, NOT: { slug: { startsWith: "qa-" } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  const catalogBySlug = new Map(catalogRows.map((item) => [item.slug, item]));

  for (const plan of CURATED_PLANS) {
    for (const day of plan.days) {
      for (const item of day.exercises) {
        if (!catalogBySlug.has(item.slug)) {
          throw new Error(`Missing catalog slug "${item.slug}" in plan "${plan.name}"`);
        }
      }
    }
  }

  const ulPplTemplate = await prisma.workoutTemplate.findUnique({
    where: { id: "tpl_ul_ppl_5day_2026" },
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

  await prisma.userWorkoutPlan.deleteMany({ where: { userId: admin.id } });

  const createdPlans = [];
  for (const [rotationOrder, plan] of CURATED_PLANS.entries()) {
    const created = await prisma.userWorkoutPlan.create({
      data: {
        userId: admin.id,
        name: plan.name,
        description: plan.description,
        sourceTemplateId: plan.sourceTemplateId,
        isActiveInRotation: plan.isActiveInRotation,
        rotationOrder,
        days: {
          create: plan.days.map((day) => ({
            dayOfWeek: day.dayOfWeek,
            title: day.title,
            isRestDay: day.isRestDay,
            exercises: {
              create: day.exercises.map((item, orderIndex) => {
                const cat = catalogBySlug.get(item.slug);
                return {
                  catalogItemId: cat.id,
                  orderIndex,
                  isPinned: item.isPinned,
                  sets: {
                    create: makeSets(item.setsCount, item.reps, cat.defaultWeightKg),
                  },
                };
              }),
            },
          })),
        },
      },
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
    createdPlans.push(created);
  }

  if (ulPplTemplate) {
    const standbyDays = new Map(ulPplTemplate.days.map((d) => [d.dayOfWeek, d]));
    const standby = await prisma.userWorkoutPlan.create({
      data: {
        userId: admin.id,
        name: "UL-PPL 5 Buổi (Dự phòng tuần bận)",
        description: "Lịch 5 buổi nghỉ T4 & CN — bật lên khi tuần nào bận không đi đủ 6 buổi.",
        sourceTemplateId: ulPplTemplate.id,
        isActiveInRotation: false,
        rotationOrder: CURATED_PLANS.length,
        days: {
          create: [1, 2, 3, 4, 5, 6, 0].map((dow) => {
            const src = standbyDays.get(dow);
            return {
              dayOfWeek: dow,
              title: src?.title || (dow === 0 ? "Chủ nhật" : `Thứ ${dow + 1}`),
              isRestDay: src ? src.isRestDay || src.exercises.length === 0 : true,
              exercises: {
                create: (src?.exercises ?? []).map((exRow, orderIndex) => ({
                  catalogItemId: exRow.catalogItemId,
                  orderIndex,
                  isPinned: false,
                  note: exRow.note,
                  sets: {
                    create: exRow.sets.map((s) => ({
                      setIndex: s.setIndex,
                      intensityPercent: s.intensityPercent,
                      targetReps: s.targetReps,
                      targetWeightKg: s.targetWeightKg,
                    })),
                  },
                })),
              },
            };
          }),
        },
      },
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
    createdPlans.push(standby);
  }

  const configData = {
    mode: "HYBRID",
    planOrderMode: "SEQUENTIAL",
    weeksPerPlan: 1,
    exerciseSource: "PLANS_ONLY",
    variationIntensity: "BALANCED",
    avoidSameWeekDuplicates: true,
    avoidLastWeekSameDay: true,
    allowDayShuffle: true,
    autoRotateWeekly: true,
    currentWeekKey,
    currentPlanId: createdPlans[0].id,
    weeksOnCurrentPlan: 1,
    rotationCursor: 0,
    shuffleSeed: 0,
  };

  await prisma.userRotationConfig.upsert({
    where: { userId: admin.id },
    create: { userId: admin.id, ...configData },
    update: configData,
  });

  const lookbackStart = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);
  const [recentLogs, recentSetLogs, existingGenerations] = await Promise.all([
    prisma.workoutLog.findMany({
      where: { userId: admin.id, workoutDate: { gte: lookbackStart } },
      orderBy: { workoutDate: "desc" },
      select: {
        workoutDate: true,
        dayOfWeek: true,
        title: true,
        exerciseLogs: { orderBy: { orderIndex: "asc" }, select: { catalogItemId: true } },
      },
    }),
    prisma.workoutExerciseLog.findMany({
      where: {
        workoutLog: { userId: admin.id },
        catalogItemId: { not: null },
        setLogs: { some: { actualWeightKg: { not: null } } },
      },
      orderBy: [{ workoutLog: { workoutDate: "desc" } }, { updatedAt: "desc" }],
      take: 250,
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
    prisma.weeklyScheduleGeneration.findMany({
      where: { userId: admin.id },
      orderBy: { weekKey: "desc" },
      take: 4,
    }),
  ]);

  const weightMap = new Map();
  for (const log of recentSetLogs) {
    if (log.catalogItemId && !weightMap.has(log.catalogItemId)) {
      const w = log.setLogs[0]?.actualWeightKg;
      if (typeof w === "number") weightMap.set(log.catalogItemId, w);
    }
  }

  const snapshotsByWeek = new Map();
  for (const gen of existingGenerations) {
    if (Array.isArray(gen.daysJson)) {
      snapshotsByWeek.set(gen.weekKey, {
        weekKey: gen.weekKey,
        sourcePlanId: gen.sourcePlanId,
        days: gen.daysJson,
      });
    }
  }
  for (const log of recentLogs) {
    const wk = getIsoWeekKeyFromDateKey(getDateKeyInTimeZone(log.workoutDate, timeZone));
    if (snapshotsByWeek.has(wk)) continue;
    const snap = snapshotsByWeek.get(wk) ?? { weekKey: wk, sourcePlanId: null, days: [] };
    const ids = log.exerciseLogs.map((e) => e.catalogItemId).filter(Boolean);
    if (ids.length > 0 && !snap.days.some((d) => d.dayOfWeek === log.dayOfWeek)) {
      snap.days.push({ dayOfWeek: log.dayOfWeek, title: log.title || "", isRestDay: false, catalogItemIds: ids });
    }
    snapshotsByWeek.set(wk, snap);
  }
  const recentWeeks = Array.from(snapshotsByWeek.values()).sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  const catalogNodes = catalogRows.map((item) => {
    const cls = resolveExerciseClassification(item);
    return {
      id: item.id,
      slug: item.slug,
      name: item.name,
      muscleGroup: item.muscleGroup,
      movementPattern: cls.movementPattern,
      exerciseTier: cls.exerciseTier,
      equipment: cls.equipment,
      defaultWeightKg: item.defaultWeightKg,
      imageUrl: item.imageUrl,
      animationUrl: item.animationUrl,
      sortOrder: item.sortOrder,
    };
  });

  const planNodes = createdPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    isActiveInRotation: plan.isActiveInRotation,
    rotationOrder: plan.rotationOrder,
    days: plan.days.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      title: day.title,
      isRestDay: day.isRestDay,
      exercises: day.exercises.map((e) => ({
        catalogItemId: e.catalogItemId,
        orderIndex: e.orderIndex,
        isPinned: e.isPinned,
        note: e.note,
        sets: e.sets.map((s) => ({
          setIndex: s.setIndex,
          intensityPercent: s.intensityPercent,
          targetReps: s.targetReps,
          targetWeightKg: s.targetWeightKg,
        })),
      })),
    })),
  }));

  const engineConfig = {
    userId: admin.id,
    mode: "HYBRID",
    planOrderMode: "SEQUENTIAL",
    weeksPerPlan: 1,
    exerciseSource: "PLANS_ONLY",
    variationIntensity: "BALANCED",
    avoidSameWeekDuplicates: true,
    avoidLastWeekSameDay: true,
    allowDayShuffle: true,
    autoRotateWeekly: true,
    currentPlanId: createdPlans[0].id,
    weeksOnCurrentPlan: 1,
    rotationCursor: 0,
    shuffleSeed: 0,
  };

  if (!plansOnly) {
    const thisWeek = generateWeeklySchedule({
      weekKey: currentWeekKey,
      plans: planNodes,
      catalog: catalogNodes,
      config: engineConfig,
      recentWeeks: recentWeeks.filter((w) => w.weekKey !== currentWeekKey),
      userHistoryWeightByCatalogId: weightMap,
      advancePlan: false,
    });

    await prisma.$transaction(
      async (tx) => {
        const existingDays = await tx.workoutDay.findMany({ where: { userId: admin.id }, select: { id: true, dayOfWeek: true } });
        const dayIdByWeek = new Map(existingDays.map((d) => [d.dayOfWeek, d.id]));

        await tx.workoutPlanSet.deleteMany({ where: { workoutDayExercise: { workoutDay: { userId: admin.id } } } });
        await tx.workoutDayExercise.deleteMany({ where: { workoutDay: { userId: admin.id } } });

        const exerciseRows = [];
        const setRows = [];
        for (const genDay of thisWeek.days) {
          const workoutDayId = dayIdByWeek.get(genDay.dayOfWeek);
          if (!workoutDayId) continue;

          await tx.workoutDay.update({
            where: { id: workoutDayId },
            data: { title: genDay.title, isRestDay: genDay.isRestDay || genDay.exercises.length === 0 },
          });

          if (genDay.isRestDay) continue;
          for (const [orderIndex, exItem] of genDay.exercises.entries()) {
            const wdeId = randomUUID();
            exerciseRows.push({
              id: wdeId,
              workoutDayId,
              catalogItemId: exItem.catalogItemId,
              orderIndex,
              note: exItem.note,
            });
            for (const s of exItem.sets) {
              setRows.push({
                id: randomUUID(),
                workoutDayExerciseId: wdeId,
                setIndex: s.setIndex,
                intensityPercent: s.intensityPercent,
                targetReps: s.targetReps,
                targetWeightKg: s.targetWeightKg,
              });
            }
          }
        }
        if (exerciseRows.length > 0) await tx.workoutDayExercise.createMany({ data: exerciseRows });
        if (setRows.length > 0) await tx.workoutPlanSet.createMany({ data: setRows });

        await tx.weeklyScheduleGeneration.upsert({
          where: { userId_weekKey: { userId: admin.id, weekKey: currentWeekKey } },
          create: {
            userId: admin.id,
            weekKey: currentWeekKey,
            sourcePlanId: thisWeek.sourcePlanId,
            sourcePlanName: thisWeek.sourcePlanName,
            shuffleSeed: 0,
            daysJson: thisWeek.days.map((d) => ({
              dayOfWeek: d.dayOfWeek,
              title: d.title,
              isRestDay: d.isRestDay,
              catalogItemIds: d.exercises.map((e) => e.catalogItemId),
            })),
          },
          update: {
            sourcePlanId: thisWeek.sourcePlanId,
            sourcePlanName: thisWeek.sourcePlanName,
            shuffleSeed: 0,
            daysJson: thisWeek.days.map((d) => ({
              dayOfWeek: d.dayOfWeek,
              title: d.title,
              isRestDay: d.isRestDay,
              catalogItemIds: d.exercises.map((e) => e.catalogItemId),
            })),
          },
        });
      },
      { timeout: 30_000 },
    );
  }

  const nextWeekKey = getNextIsoWeekKey(currentWeekKey);
  const weekAfterKey = getNextIsoWeekKey(nextWeekKey);

  const nextWeek = generateWeeklySchedule({
    weekKey: nextWeekKey,
    plans: planNodes,
    catalog: catalogNodes,
    config: engineConfig,
    recentWeeks,
    userHistoryWeightByCatalogId: weightMap,
    advancePlan: true,
  });

  const nextWeekSnap = {
    weekKey: nextWeek.weekKey,
    sourcePlanId: nextWeek.sourcePlanId,
    days: nextWeek.days.map((d) => ({
      dayOfWeek: d.dayOfWeek,
      title: d.title,
      isRestDay: d.isRestDay,
      catalogItemIds: d.exercises.map((e) => e.catalogItemId),
    })),
  };

  const weekAfter = generateWeeklySchedule({
    weekKey: weekAfterKey,
    plans: planNodes,
    catalog: catalogNodes,
    config: {
      ...engineConfig,
      currentPlanId: nextWeek.sourcePlanId,
      weeksOnCurrentPlan: nextWeek.nextWeeksOnCurrentPlan,
      rotationCursor: nextWeek.nextCursor,
    },
    recentWeeks: [nextWeekSnap, ...recentWeeks],
    userHistoryWeightByCatalogId: weightMap,
    advancePlan: true,
  });

  console.log(`Seeded ${createdPlans.length} multi-split plans for "${admin.email}" (plansOnly=${plansOnly}, allowDayShuffle=true).`);
  for (const label of [
    { name: `PROJECTED NEXT WEEK (${nextWeek.weekKey})`, data: nextWeek },
    { name: `PROJECTED WEEK AFTER (${weekAfter.weekKey})`, data: weekAfter },
  ]) {
    console.log(`\n=== ${label.name} | Plan: ${label.data.sourcePlanName} ===`);
    console.log(
      `Stats: swapped=${label.data.stats.swappedCount}, dayShuffled=${label.data.stats.dayShuffled}, sameWeekDups=${label.data.stats.sameWeekDuplicateCount}, lastWeekSameDay=${label.data.stats.sameDayLastWeekRepeatCount}`,
    );
    for (const d of label.data.days) {
      console.log(`  DOW ${d.dayOfWeek} (${d.title}): ${d.isRestDay ? "Nghỉ" : d.exercises.map((e) => e.name).join(" | ")}`);
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
