import assert from "node:assert/strict";
import test from "node:test";
import { planBusyExerciseDeferral, type SessionExerciseNode } from "./today-busy-deferral.ts";

function ex(
  id: string,
  name: string,
  movementPattern: string,
  exerciseTier: SessionExerciseNode["exerciseTier"],
  equipment: string,
  orderIndex: number,
  isCompleted = false,
): SessionExerciseNode {
  return {
    id,
    catalogItemId: id,
    name,
    muscleGroup: null,
    movementPattern,
    exerciseTier,
    equipment,
    orderIndex,
    isCompleted,
    completedSets: 0,
  };
}

test("Push A: when Smith Machine Bench Press is busy, chooses Upright Row (zero chest/triceps fatigue) and queues Smith right after", () => {
  const pushA: SessionExerciseNode[] = [
    ex("incline", "Incline Machine Chest Press", "horizontal_press_incline", "secondary_compound", "machine", 0, true),
    ex("smith-bench", "Smith Machine Bench Press", "horizontal_press_flat", "secondary_compound", "smith", 1, false),
    ex("fly", "Dumbbell Fly", "chest_isolation_fly", "isolation", "dumbbell", 2, false),
    ex("arnold", "Arnold Press", "vertical_press", "secondary_compound", "dumbbell", 3, false),
    ex("upright", "Upright Row", "lateral_delt_isolation", "isolation", "dumbbell", 4, false),
    ex("oh-ext", "Overhead Triceps Extension", "triceps_overhead", "isolation", "dumbbell", 5, false),
    ex("pushdown", "Triceps Pushdown", "triceps_pushdown", "isolation", "cable", 6, false),
  ];

  const plan = planBusyExerciseDeferral({ exercises: pushA, busyExerciseId: "smith-bench" });
  assert.ok(plan);
  assert.equal(plan.chosenExercise.id, "upright");
  assert.deepEqual(plan.reorderedIds, [
    "incline",
    "upright",
    "smith-bench",
    "fly",
    "arnold",
    "oh-ext",
    "pushdown",
  ]);
});

test("Legs A: when Hack Squat is busy, never pre-fatigues quads with Leg Extension and keeps Hack Squat right after chosen exercise", () => {
  const legsA: SessionExerciseNode[] = [
    ex("hack", "Sled Full Hack Squat", "knee_dominant_compound", "primary_compound", "machine", 0),
    ex("leg-ext", "Leg Extension", "quad_isolation", "isolation", "machine", 1),
    ex("leg-curl", "Lying Leg Curl", "hamstring_isolation", "isolation", "machine", 2),
    ex("calf", "Standing Calf Raise", "calf_isolation", "isolation", "machine", 3),
  ];

  const plan = planBusyExerciseDeferral({ exercises: legsA, busyExerciseId: "hack" });
  assert.ok(plan);
  assert.notEqual(plan.chosenExercise.id, "leg-ext");
  assert.equal(plan.chosenExercise.id, "leg-curl");
  assert.deepEqual(plan.reorderedIds, ["leg-curl", "hack", "leg-ext", "calf"]);
});

test("Pull A: when Lat Pulldown is busy, never pre-fatigues biceps with curls", () => {
  const pullA: SessionExerciseNode[] = [
    ex("pulldown", "Lat Pulldown", "vertical_pull", "primary_compound", "cable", 0),
    ex("curl-1", "Incline Dumbbell Curl", "biceps_curl_strict", "isolation", "dumbbell", 1),
    ex("curl-2", "Hammer Curl", "biceps_brachialis", "isolation", "dumbbell", 2),
    ex("face-pull", "Face Pull", "rear_delt_isolation", "isolation", "cable", 3),
  ];

  const plan = planBusyExerciseDeferral({ exercises: pullA, busyExerciseId: "pulldown" });
  assert.ok(plan);
  assert.equal(plan.chosenExercise.id, "face-pull");
  assert.deepEqual(plan.reorderedIds, ["face-pull", "pulldown", "curl-1", "curl-2"]);
});

test("Avoids ping-ponging back to a recently busy exercise", () => {
  const session: SessionExerciseNode[] = [
    ex("ex-1", "Smith Machine Bench Press", "horizontal_press_flat", "secondary_compound", "smith", 0),
    ex("ex-2", "Upright Row", "lateral_delt_isolation", "isolation", "dumbbell", 1),
    ex("ex-3", "Arnold Press", "vertical_press", "secondary_compound", "dumbbell", 2),
  ];

  const plan = planBusyExerciseDeferral({
    exercises: session,
    busyExerciseId: "ex-2",
    recentlyBusyIds: ["ex-1"],
  });
  assert.ok(plan);
  assert.equal(plan.chosenExercise.id, "ex-3");
  assert.deepEqual(plan.reorderedIds, ["ex-1", "ex-3", "ex-2"]);
});

test("Returns null when no other unfinished exercise remains", () => {
  const session: SessionExerciseNode[] = [
    ex("ex-1", "Incline Press", "horizontal_press_incline", "primary_compound", "dumbbell", 0, true),
    ex("ex-2", "Smith Machine Bench Press", "horizontal_press_flat", "secondary_compound", "smith", 1, false),
  ];

  assert.equal(planBusyExerciseDeferral({ exercises: session, busyExerciseId: "ex-2" }), null);
});
