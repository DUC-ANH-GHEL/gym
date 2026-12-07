import assert from "node:assert/strict";
import test from "node:test";
import { inferExerciseClassification, resolveExerciseClassification } from "./exercise-classification.ts";

test("classifies leg exercises into accurate biomechanical slots and tiers", () => {
  assert.deepEqual(inferExerciseClassification({ slug: "squat", name: "Squat", muscleGroup: "Đùi trước" }), {
    movementPattern: "knee_dominant_compound",
    exerciseTier: "primary_compound",
    equipment: "barbell",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "hack-squat", name: "Hack Squat", muscleGroup: "Đùi trước" }), {
    movementPattern: "knee_dominant_compound",
    exerciseTier: "primary_compound",
    equipment: "machine",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "leg-press", name: "Leg Press", muscleGroup: "Đùi trước" }), {
    movementPattern: "knee_dominant_compound",
    exerciseTier: "primary_compound",
    equipment: "machine",
  });

  assert.deepEqual(
    inferExerciseClassification({ slug: "bulgarian-split-squat", name: "Bulgarian Split Squat", muscleGroup: "Đùi trước" }),
    {
      movementPattern: "unilateral_leg",
      exerciseTier: "secondary_compound",
      equipment: "dumbbell",
    },
  );

  assert.deepEqual(inferExerciseClassification({ slug: "sissy-squat", name: "Sissy Squat", muscleGroup: "Đùi trước" }), {
    movementPattern: "quad_isolation",
    exerciseTier: "isolation",
    equipment: "bodyweight",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "reverse-v-squat", name: "Reverse V-Squat", muscleGroup: "Mông" }), {
    movementPattern: "knee_dominant_compound",
    exerciseTier: "secondary_compound",
    equipment: "machine",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "leg-extension", name: "Leg Extension", muscleGroup: "Đùi trước" }), {
    movementPattern: "quad_isolation",
    exerciseTier: "isolation",
    equipment: "machine",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "romanian-deadlift", name: "Romanian Deadlift", muscleGroup: "Đùi sau" }), {
    movementPattern: "hip_hinge_compound",
    exerciseTier: "primary_compound",
    equipment: "barbell",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "lying-leg-curl", name: "Lying Leg Curl", muscleGroup: "Đùi sau" }), {
    movementPattern: "hamstring_isolation",
    exerciseTier: "isolation",
    equipment: "machine",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "hip-thrust", name: "Hip Thrust", muscleGroup: "Mông" }), {
    movementPattern: "glute_isolation",
    exerciseTier: "secondary_compound",
    equipment: "barbell",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "standing-calf-raise", name: "Standing Calf Raise", muscleGroup: "Bắp chân" }), {
    movementPattern: "calf_isolation",
    exerciseTier: "isolation",
    equipment: "machine",
  });

  assert.deepEqual(inferExerciseClassification({ slug: "seated-calf-raise", name: "Seated Calf Raise", muscleGroup: "Bắp chân" }), {
    movementPattern: "calf_isolation",
    exerciseTier: "isolation",
    equipment: "machine",
  });
});

test("classifies upper body push, pull, arms, and core exercises", () => {
  assert.equal(inferExerciseClassification({ slug: "bench-press", name: "Bench Press", muscleGroup: "Ngực" }).movementPattern, "horizontal_press_flat");
  assert.equal(inferExerciseClassification({ slug: "incline-dumbbell-press", name: "Incline Dumbbell Press", muscleGroup: "Ngực" }).movementPattern, "horizontal_press_incline");
  assert.equal(inferExerciseClassification({ slug: "pec-deck-fly", name: "Pec Deck Fly", muscleGroup: "Ngực" }).movementPattern, "chest_isolation_fly");
  assert.deepEqual(inferExerciseClassification({ slug: "reverse-pec-deck", name: "Reverse Pec Deck", muscleGroup: "Vai" }), {
    movementPattern: "rear_delt_isolation",
    exerciseTier: "isolation",
    equipment: "machine",
  });
  assert.equal(inferExerciseClassification({ slug: "lat-pulldown", name: "Lat Pulldown", muscleGroup: "Xô" }).movementPattern, "vertical_pull");
  assert.deepEqual(
    inferExerciseClassification({ slug: "straight-arm-lat-pulldown", name: "Straight-Arm Lat Pulldown", muscleGroup: "Xô" }),
    {
      movementPattern: "lat_isolation",
      exerciseTier: "isolation",
      equipment: "cable",
    },
  );
  assert.deepEqual(inferExerciseClassification({ slug: "lever-seated-row", name: "Lever Seated Row", muscleGroup: "Lưng" }), {
    movementPattern: "horizontal_pull_row",
    exerciseTier: "secondary_compound",
    equipment: "machine",
  });
  assert.equal(inferExerciseClassification({ slug: "seated-cable-row", name: "Seated Cable Row", muscleGroup: "Lưng" }).movementPattern, "horizontal_pull_row");
  assert.equal(inferExerciseClassification({ slug: "lateral-raise", name: "Lateral Raise", muscleGroup: "Vai" }).movementPattern, "lateral_delt_isolation");
  assert.equal(inferExerciseClassification({ slug: "face-pull", name: "Face Pull", muscleGroup: "Vai" }).movementPattern, "rear_delt_isolation");
  assert.equal(inferExerciseClassification({ slug: "preacher-curl", name: "Preacher Curl", muscleGroup: "Tay trước" }).movementPattern, "biceps_curl_strict");
  assert.equal(inferExerciseClassification({ slug: "hammer-curl", name: "Hammer Curl", muscleGroup: "Tay trước" }).movementPattern, "biceps_brachialis");
  assert.equal(inferExerciseClassification({ slug: "rope-triceps-pushdown", name: "Rope Triceps Pushdown", muscleGroup: "Tay sau" }).movementPattern, "triceps_pushdown");
  assert.equal(inferExerciseClassification({ slug: "ab-wheel-rollout", name: "Ab Wheel Rollout", muscleGroup: "Bụng" }).movementPattern, "core_anti_extension");
});

test("resolveExerciseClassification keeps explicit DB overrides while filling missing fields", () => {
  const resolved = resolveExerciseClassification({
    slug: "bulgarian-split-squat",
    name: "Bulgarian Split Squat",
    muscleGroup: "Đùi trước",
    movementPattern: "unilateral_leg",
    exerciseTier: null,
    equipment: "dumbbell",
  });

  assert.deepEqual(resolved, {
    movementPattern: "unilateral_leg",
    exerciseTier: "secondary_compound",
    equipment: "dumbbell",
  });
});
