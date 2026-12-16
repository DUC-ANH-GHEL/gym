import assert from "node:assert/strict";
import test from "node:test";
import {
  generateWeeklySchedule,
  suggestSwapOptionsForExercise,
  type CatalogExerciseNode,
  type RotationConfigInput,
  type UserPlanNode,
} from "./schedule-rotation-engine.ts";

const CATALOG: CatalogExerciseNode[] = [
  // Knee-dominant compounds (Primary & Secondary)
  { id: "squat", slug: "squat", name: "Barbell Squat", muscleGroup: "Đùi trước", movementPattern: "knee_dominant_compound", exerciseTier: "primary_compound", equipment: "barbell", defaultWeightKg: 80, imageUrl: "/a.jpg", animationUrl: "/a.gif" },
  { id: "hack-squat", slug: "hack-squat", name: "Hack Squat", muscleGroup: "Đùi trước", movementPattern: "knee_dominant_compound", exerciseTier: "primary_compound", equipment: "machine", defaultWeightKg: 60, imageUrl: "/b.jpg", animationUrl: "/b.gif" },
  { id: "leg-press", slug: "leg-press", name: "Leg Press", muscleGroup: "Đùi trước", movementPattern: "knee_dominant_compound", exerciseTier: "primary_compound", equipment: "machine", defaultWeightKg: 100, imageUrl: "/c.jpg", animationUrl: "/c.gif" },
  { id: "front-squat", slug: "front-squat", name: "Front Squat", muscleGroup: "Đùi trước", movementPattern: "knee_dominant_compound", exerciseTier: "primary_compound", equipment: "barbell", defaultWeightKg: 60, imageUrl: "/d.jpg", animationUrl: "/d.gif" },
  // Quad isolation (must NOT replace primary_compound squat)
  { id: "leg-ext", slug: "leg-extension", name: "Leg Extension", muscleGroup: "Đùi trước", movementPattern: "quad_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 35, imageUrl: "/e.jpg", animationUrl: "/e.gif" },
  { id: "sissy-squat", slug: "sissy-squat", name: "Sissy Squat", muscleGroup: "Đùi trước", movementPattern: "quad_isolation", exerciseTier: "isolation", equipment: "bodyweight", defaultWeightKg: null, imageUrl: "/f.jpg", animationUrl: "/f.gif" },
  // Hip hinge compounds
  { id: "rdl", slug: "romanian-deadlift", name: "Romanian Deadlift", muscleGroup: "Đùi sau", movementPattern: "hip_hinge_compound", exerciseTier: "primary_compound", equipment: "barbell", defaultWeightKg: 70, imageUrl: "/g.jpg", animationUrl: "/g.gif" },
  { id: "stiff-dl", slug: "stiff-leg-deadlift", name: "Stiff-leg Deadlift", muscleGroup: "Đùi sau", movementPattern: "hip_hinge_compound", exerciseTier: "secondary_compound", equipment: "dumbbell", defaultWeightKg: 24, imageUrl: "/h.jpg", animationUrl: "/h.gif" },
  { id: "good-morning", slug: "good-morning", name: "Good Morning", muscleGroup: "Đùi sau", movementPattern: "hip_hinge_compound", exerciseTier: "secondary_compound", equipment: "barbell", defaultWeightKg: 40, imageUrl: "/i.jpg", animationUrl: "/i.gif" },
  // Hamstring isolation
  { id: "lying-curl", slug: "lying-leg-curl", name: "Lying Leg Curl", muscleGroup: "Đùi sau", movementPattern: "hamstring_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 30, imageUrl: "/j.jpg", animationUrl: "/j.gif" },
  { id: "seated-curl", slug: "seated-leg-curl", name: "Seated Leg Curl", muscleGroup: "Đùi sau", movementPattern: "hamstring_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 35, imageUrl: "/k.jpg", animationUrl: "/k.gif" },
  { id: "standing-curl", slug: "standing-leg-curl", name: "Standing Leg Curl", muscleGroup: "Đùi sau", movementPattern: "hamstring_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 20, imageUrl: "/l.jpg", animationUrl: "/l.gif" },
  // Calves
  { id: "standing-calf", slug: "standing-calf-raise", name: "Standing Calf Raise", muscleGroup: "Bắp chân", movementPattern: "calf_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 40, imageUrl: "/m.jpg", animationUrl: "/m.gif" },
  { id: "seated-calf", slug: "seated-calf-raise", name: "Seated Calf Raise", muscleGroup: "Bắp chân", movementPattern: "calf_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 30, imageUrl: "/n.jpg", animationUrl: "/n.gif" },
  { id: "leg-press-calf", slug: "leg-press-calf-raise", name: "Leg Press Calf Raise", muscleGroup: "Bắp chân", movementPattern: "calf_isolation", exerciseTier: "isolation", equipment: "machine", defaultWeightKg: 60, imageUrl: "/o.jpg", animationUrl: "/o.gif" },
  // Upper Push & Pull for day shuffle / multi-plan tests
  { id: "bench", slug: "bench-press", name: "Bench Press", muscleGroup: "Ngực", movementPattern: "horizontal_press_flat", exerciseTier: "primary_compound", equipment: "barbell", defaultWeightKg: 60 },
  { id: "db-bench", slug: "dumbbell-bench-press", name: "Dumbbell Bench Press", muscleGroup: "Ngực", movementPattern: "horizontal_press_flat", exerciseTier: "primary_compound", equipment: "dumbbell", defaultWeightKg: 22 },
  { id: "pulldown", slug: "lat-pulldown", name: "Lat Pulldown", muscleGroup: "Xô", movementPattern: "vertical_pull", exerciseTier: "primary_compound", equipment: "cable", defaultWeightKg: 45 },
  { id: "pullup", slug: "pull-up", name: "Pull-up", muscleGroup: "Xô", movementPattern: "vertical_pull", exerciseTier: "primary_compound", equipment: "bodyweight", defaultWeightKg: null },
];

function makeLegDay(dayOfWeek: number, title: string, pinnedIds = new Set<string>()): UserPlanNode["days"][number] {
  const ids = ["squat", "rdl", "leg-ext", "lying-curl", "standing-calf"];
  return {
    dayOfWeek,
    title,
    isRestDay: false,
    exercises: ids.map((id, orderIndex) => ({
      catalogItemId: id,
      orderIndex,
      isPinned: pinnedIds.has(id),
      note: null,
      sets: [
        { setIndex: 0, intensityPercent: 75, targetReps: 10, targetWeightKg: id === "squat" ? 85 : null },
        { setIndex: 1, intensityPercent: 85, targetReps: 8, targetWeightKg: id === "squat" ? 95 : null },
      ],
    })),
  };
}

function basePlan(pinnedIds = new Set<string>()): UserPlanNode {
  return {
    id: "plan-a",
    name: "PPL + Chân 2 buổi",
    isActiveInRotation: true,
    rotationOrder: 0,
    days: [
      {
        dayOfWeek: 1,
        title: "Push",
        isRestDay: false,
        exercises: [{ catalogItemId: "bench", orderIndex: 0, isPinned: false, note: null, sets: [] }],
      },
      {
        dayOfWeek: 2,
        title: "Pull",
        isRestDay: false,
        exercises: [{ catalogItemId: "pulldown", orderIndex: 0, isPinned: false, note: null, sets: [] }],
      },
      makeLegDay(3, "Chân A (Thứ 4)", pinnedIds),
      { dayOfWeek: 4, title: "Nghỉ", isRestDay: true, exercises: [] },
      { dayOfWeek: 5, title: "Nghỉ", isRestDay: true, exercises: [] },
      makeLegDay(6, "Chân B (Thứ 7)", pinnedIds),
      { dayOfWeek: 0, title: "Nghỉ", isRestDay: true, exercises: [] },
    ],
  };
}

function baseConfig(overrides: Partial<RotationConfigInput> = {}): RotationConfigInput {
  return {
    userId: "user-1",
    mode: "HYBRID",
    planOrderMode: "SEQUENTIAL",
    weeksPerPlan: 1,
    exerciseSource: "PLANS_THEN_CATALOG",
    variationIntensity: "BALANCED",
    avoidSameWeekDuplicates: true,
    avoidLastWeekSameDay: true,
    allowDayShuffle: false,
    autoRotateWeekly: true,
    currentPlanId: "plan-a",
    weeksOnCurrentPlan: 1,
    rotationCursor: 0,
    shuffleSeed: 0,
    ...overrides,
  };
}

test("Wed and Sat leg days get 0 duplicate exercises while preserving exact movement patterns and tiers", () => {
  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig(),
  });

  const wed = result.days.find((d) => d.dayOfWeek === 3)!;
  const sat = result.days.find((d) => d.dayOfWeek === 6)!;

  assert.equal(wed.exercises.length, 5);
  assert.equal(sat.exercises.length, 5);

  const wedIds = new Set(wed.exercises.map((e) => e.catalogItemId));
  const satIds = new Set(sat.exercises.map((e) => e.catalogItemId));

  // Zero overlap between Wednesday and Saturday
  for (const id of wedIds) {
    assert.equal(satIds.has(id), false, `Duplicate leg exercise across Wed and Sat: ${id}`);
  }

  // Every slot kept exact biomechanical movement pattern and compatible tier
  for (let i = 0; i < 5; i += 1) {
    assert.equal(sat.exercises[i].movementPattern, wed.exercises[i].movementPattern);
  }
  assert.ok(["primary_compound", "secondary_compound"].includes(wed.exercises[0].exerciseTier));
  assert.ok(["primary_compound", "secondary_compound"].includes(sat.exercises[0].exerciseTier));
  assert.notEqual(sat.exercises[0].catalogItemId, "leg-ext");
  assert.equal(result.stats.sameWeekDuplicateCount, 0);
});

test("Week 2 Wednesday does not repeat Week 1 Wednesday exercises", () => {
  const week1 = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig(),
  });

  const week2 = generateWeeklySchedule({
    weekKey: "2026-W51",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig(),
    recentWeeks: [
      {
        weekKey: week1.weekKey,
        sourcePlanId: week1.sourcePlanId,
        days: week1.days.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          title: d.title,
          isRestDay: d.isRestDay,
          catalogItemIds: d.exercises.map((e) => e.catalogItemId),
        })),
      },
    ],
  });

  const w1WedIds = new Set(week1.days.find((d) => d.dayOfWeek === 3)!.exercises.map((e) => e.catalogItemId));
  const w2WedIds = week2.days.find((d) => d.dayOfWeek === 3)!.exercises.map((e) => e.catalogItemId);

  for (const id of w2WedIds) {
    assert.equal(w1WedIds.has(id), false, `Repeated Wed exercise from previous week: ${id}`);
  }
  assert.equal(week2.stats.sameDayLastWeekRepeatCount, 0);
});

test("Pinned exercises stay fixed on first appearance while duplicate on second day still deduplicates", () => {
  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan(new Set(["squat"]))],
    catalog: CATALOG,
    config: baseConfig(),
  });

  const wed = result.days.find((d) => d.dayOfWeek === 3)!;
  const sat = result.days.find((d) => d.dayOfWeek === 6)!;

  assert.equal(wed.exercises[0].catalogItemId, "squat");
  assert.equal(wed.exercises[0].wasSwapped, false);
  assert.notEqual(sat.exercises[0].catalogItemId, "squat");
});

test("CONSERVATIVE mode keeps primary compounds intact on first appearance and rotates accessories", () => {
  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig({ variationIntensity: "CONSERVATIVE" }),
    recentWeeks: [
      {
        weekKey: "2026-W49",
        sourcePlanId: "plan-a",
        days: [
          { dayOfWeek: 3, title: "Chân A", isRestDay: false, catalogItemIds: ["squat", "rdl", "leg-ext", "lying-curl", "standing-calf"] },
          { dayOfWeek: 6, title: "Chân B", isRestDay: false, catalogItemIds: ["hack-squat", "stiff-dl", "sissy-squat", "seated-curl", "seated-calf"] },
        ],
      },
    ],
  });

  const wed = result.days.find((d) => d.dayOfWeek === 3)!;
  assert.equal(wed.exercises[0].catalogItemId, "squat");
  assert.equal(wed.exercises[1].catalogItemId, "rdl");
  assert.notEqual(wed.exercises[2].catalogItemId, "leg-ext");
  assert.notEqual(wed.exercises[3].catalogItemId, "lying-curl");
});

test("Swapped exercise never inherits old exercise targetWeightKg and uses its own history/default weight", () => {
  const userWeights = new Map<string, number>([
    ["hack-squat", 55],
    ["leg-press", 110],
    ["front-squat", 65],
  ]);

  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig(),
    userHistoryWeightByCatalogId: userWeights,
  });

  const sat = result.days.find((d) => d.dayOfWeek === 6)!;
  const satFirst = sat.exercises[0];
  assert.notEqual(satFirst.catalogItemId, "squat");
  // Old squat set had 85/95kg; swapped exercise must use its own weight from userWeights
  assert.equal(satFirst.sets[0].targetWeightKg, userWeights.get(satFirst.catalogItemId));
  assert.equal(satFirst.sets[1].targetWeightKg, userWeights.get(satFirst.catalogItemId));
});

test("PLANS_ONLY mode mixes exercises strictly from loaded user plans", () => {
  const planA = basePlan();
  const planB: UserPlanNode = {
    id: "plan-b",
    name: "Plan B",
    isActiveInRotation: true,
    rotationOrder: 1,
    days: [
      { dayOfWeek: 1, title: "Push B", isRestDay: false, exercises: [{ catalogItemId: "db-bench", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      { dayOfWeek: 2, title: "Pull B", isRestDay: false, exercises: [{ catalogItemId: "pullup", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      {
        dayOfWeek: 3,
        title: "Legs B",
        isRestDay: false,
        exercises: [
          { catalogItemId: "hack-squat", orderIndex: 0, isPinned: false, note: null, sets: [] },
          { catalogItemId: "stiff-dl", orderIndex: 1, isPinned: false, note: null, sets: [] },
          { catalogItemId: "sissy-squat", orderIndex: 2, isPinned: false, note: null, sets: [] },
          { catalogItemId: "seated-curl", orderIndex: 3, isPinned: false, note: null, sets: [] },
          { catalogItemId: "seated-calf", orderIndex: 4, isPinned: false, note: null, sets: [] },
        ],
      },
      { dayOfWeek: 4, title: "Nghỉ", isRestDay: true, exercises: [] },
      { dayOfWeek: 5, title: "Nghỉ", isRestDay: true, exercises: [] },
      { dayOfWeek: 6, title: "Nghỉ", isRestDay: true, exercises: [] },
      { dayOfWeek: 0, title: "Nghỉ", isRestDay: true, exercises: [] },
    ],
  };

  const allowedIds = new Set<string>();
  for (const p of [planA, planB]) {
    for (const d of p.days) {
      for (const e of d.exercises) allowedIds.add(e.catalogItemId);
    }
  }

  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [planA, planB],
    catalog: CATALOG,
    config: baseConfig({ exerciseSource: "PLANS_ONLY", mode: "EXERCISE_ROTATION" }),
  });

  for (const d of result.days) {
    for (const e of d.exercises) {
      assert.equal(allowedIds.has(e.catalogItemId), true, `Picked exercise outside PLANS_ONLY pool: ${e.catalogItemId}`);
    }
  }
});

test("PLAN_ROTATION alternates between plans sequentially across weeks", () => {
  const planA = basePlan();
  const planB: UserPlanNode = { ...basePlan(), id: "plan-b", name: "Upper/Lower B", rotationOrder: 1 };

  const w1 = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [planA, planB],
    catalog: CATALOG,
    config: baseConfig({ mode: "PLAN_ROTATION", currentPlanId: "plan-a", weeksOnCurrentPlan: 1, weeksPerPlan: 1 }),
    advancePlan: true,
  });

  assert.equal(w1.sourcePlanId, "plan-b");
  assert.equal(w1.nextCursor, 1);

  const w2 = generateWeeklySchedule({
    weekKey: "2026-W51",
    plans: [planA, planB],
    catalog: CATALOG,
    config: baseConfig({ mode: "PLAN_ROTATION", currentPlanId: "plan-b", weeksOnCurrentPlan: 1, weeksPerPlan: 1 }),
    advancePlan: true,
  });

  assert.equal(w2.sourcePlanId, "plan-a");
  assert.equal(w2.nextCursor, 0);
});

test("allowDayShuffle keeps rest days locked and avoids consecutive lower-body days", () => {
  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [basePlan()],
    catalog: CATALOG,
    config: baseConfig({ allowDayShuffle: true, shuffleSeed: 1 }),
  });

  // Rest days (Thu=4, Fri=5, Sun=0) remain rest days
  assert.equal(result.days.find((d) => d.dayOfWeek === 4)!.isRestDay, true);
  assert.equal(result.days.find((d) => d.dayOfWeek === 5)!.isRestDay, true);
  assert.equal(result.days.find((d) => d.dayOfWeek === 0)!.isRestDay, true);

  // Training days (Mon=1, Tue=2, Wed=3, Sat=6): leg days should NOT sit consecutively on Mon-Tue or Tue-Wed
  const legDays = result.days.filter((d) => d.title.includes("Chân")).map((d) => d.dayOfWeek);
  assert.equal(legDays.length, 2);
  const areMonTue = legDays.includes(1) && legDays.includes(2);
  const areTueWed = legDays.includes(2) && legDays.includes(3);
  assert.equal(areMonTue || areTueWed, false, `Two leg days placed consecutively: ${legDays.join(",")}`);
});

test("suggestSwapOptionsForExercise returns compatible equivalents excluding current day exercises", () => {
  const suggestions = suggestSwapOptionsForExercise({
    currentCatalogItemId: "squat",
    dayCatalogItemIds: new Set(["squat", "rdl", "leg-ext"]),
    weekCatalogItemIds: new Set(["squat", "hack-squat", "rdl", "leg-ext"]),
    catalog: CATALOG,
  });

  const ids = suggestions.map((s) => s.catalogItemId);
  assert.equal(ids.includes("squat"), false);
  assert.equal(ids.includes("leg-ext"), false); // isolation cannot replace primary_compound
  assert.equal(ids.includes("leg-press"), true);
  // leg-press (not trained this week) should rank above hack-squat (already trained this week)
  assert.ok(ids.indexOf("leg-press") < ids.indexOf("hack-squat"));
});

test("keeps unique movementPattern exercise instead of falling back to another pattern in same muscleGroup", () => {
  const catalogWithShrug: CatalogExerciseNode[] = [
    ...CATALOG,
    { id: "shrug", slug: "dumbbell-shrug", name: "Dumbbell Shrug", muscleGroup: "Vai", movementPattern: "trap_shrug", exerciseTier: "isolation", equipment: "dumbbell", defaultWeightKg: 20 },
    { id: "lat-raise", slug: "lateral-raise", name: "Lateral Raise", muscleGroup: "Vai", movementPattern: "lateral_delt_isolation", exerciseTier: "isolation", equipment: "dumbbell", defaultWeightKg: 8 },
  ];
  const pullPlan: UserPlanNode = {
    id: "pull-plan",
    name: "Pull Plan",
    isActiveInRotation: true,
    rotationOrder: 0,
    days: [
      {
        dayOfWeek: 5,
        title: "Pull",
        isRestDay: false,
        exercises: [{ catalogItemId: "shrug", orderIndex: 0, isPinned: false, note: null, sets: [] }],
      },
    ],
  };

  const result = generateWeeklySchedule({
    weekKey: "2026-W50",
    plans: [pullPlan],
    catalog: catalogWithShrug,
    config: baseConfig({ currentPlanId: "pull-plan", exerciseSource: "PLANS_ONLY" }),
  });

  const fri = result.days.find((d) => d.dayOfWeek === 5)!;
  assert.equal(fri.exercises[0].catalogItemId, "shrug");
});

test("allowDayShuffle moves Legs off last week's Wed/Sat weekdays with 72h recovery and rewrites weekday titles cleanly", () => {
  const sixDayPpl: UserPlanNode = {
    id: "ppl-6",
    name: "PPL 6",
    isActiveInRotation: true,
    rotationOrder: 0,
    days: [
      { dayOfWeek: 1, title: "Thứ 2 - PUSH A", isRestDay: false, exercises: [{ catalogItemId: "bench", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      { dayOfWeek: 2, title: "Thứ 3 - PULL A", isRestDay: false, exercises: [{ catalogItemId: "pulldown", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      makeLegDay(3, "Thứ 4 - LEGS A"),
      { dayOfWeek: 4, title: "Thứ 5 - PUSH B", isRestDay: false, exercises: [{ catalogItemId: "db-bench", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      { dayOfWeek: 5, title: "Thứ 6 - PULL B", isRestDay: false, exercises: [{ catalogItemId: "pullup", orderIndex: 0, isPinned: false, note: null, sets: [] }] },
      makeLegDay(6, "Thứ 7 - LEGS B"),
      { dayOfWeek: 0, title: "Chủ nhật - Nghỉ", isRestDay: true, exercises: [] },
    ],
  };

  const result = generateWeeklySchedule({
    weekKey: "2026-W52",
    plans: [sixDayPpl],
    catalog: CATALOG,
    config: baseConfig({ currentPlanId: "ppl-6", allowDayShuffle: true }),
    recentWeeks: [
      {
        weekKey: "2026-W51",
        sourcePlanId: "ppl-6",
        days: [
          { dayOfWeek: 1, title: "Thứ 2 - PUSH A", isRestDay: false, catalogItemIds: ["bench"] },
          { dayOfWeek: 2, title: "Thứ 3 - PULL A", isRestDay: false, catalogItemIds: ["pulldown"] },
          { dayOfWeek: 3, title: "Thứ 4 - LEGS A", isRestDay: false, catalogItemIds: ["squat", "rdl", "leg-ext", "lying-curl", "standing-calf"] },
          { dayOfWeek: 4, title: "Thứ 5 - PUSH B", isRestDay: false, catalogItemIds: ["db-bench"] },
          { dayOfWeek: 5, title: "Thứ 6 - PULL B", isRestDay: false, catalogItemIds: ["pullup"] },
          { dayOfWeek: 6, title: "Thứ 7 - LEGS B", isRestDay: false, catalogItemIds: ["hack-squat", "stiff-dl", "sissy-squat", "seated-curl", "seated-calf"] },
          { dayOfWeek: 0, title: "Chủ nhật - Nghỉ", isRestDay: true, catalogItemIds: [] },
        ],
      },
    ],
  });

  const legDays = result.days.filter((d) => d.title.includes("LEGS"));
  assert.equal(legDays.length, 2);
  const legDows = legDays.map((d) => d.dayOfWeek);
  // Neither leg day stayed on Wed (3) or Sat (6)
  assert.equal(legDows.includes(3), false, `Legs stayed on Wed: ${legDows}`);
  assert.equal(legDows.includes(6), false, `Legs stayed on Sat: ${legDows}`);
  // Spaced 3 days apart around the 6-day cycle (1 & 4, or 2 & 5)
  assert.equal(Math.abs(legDows[0] - legDows[1]), 3);
  // Weekday prefix rewritten cleanly (no double "Thứ 2 - Thứ 4 - ...")
  for (const d of legDays) {
    const matches = d.title.match(/Thứ\s+[2-7]/g) ?? [];
    assert.equal(matches.length, 1, `Duplicate weekday prefix in title: ${d.title}`);
  }
});
