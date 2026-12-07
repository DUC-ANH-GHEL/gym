export type ExerciseTier = "primary_compound" | "secondary_compound" | "isolation";

export type SessionExerciseNode = {
  id: string;
  catalogItemId: string | null;
  name: string;
  muscleGroup: string | null;
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: string;
  orderIndex: number;
  isCompleted: boolean;
  completedSets: number;
};

export type BusyDeferralPlan = {
  chosenExercise: SessionExerciseNode;
  reorderedIds: string[];
  reason: string;
};

type FatigueProfile = {
  primary: string[];
  synergists: string[];
};

const PATTERN_FATIGUE_MAP: Record<string, FatigueProfile> = {
  horizontal_press_flat: { primary: ["chest"], synergists: ["triceps", "front_delt"] },
  horizontal_press_incline: { primary: ["chest"], synergists: ["triceps", "front_delt"] },
  horizontal_press_decline: { primary: ["chest"], synergists: ["triceps", "front_delt"] },
  chest_isolation_fly: { primary: ["chest"], synergists: [] },

  vertical_press: { primary: ["front_delt", "side_delt"], synergists: ["triceps"] },
  lateral_delt_isolation: { primary: ["side_delt"], synergists: [] },
  front_delt_isolation: { primary: ["front_delt"], synergists: [] },
  rear_delt_isolation: { primary: ["rear_delt"], synergists: [] },
  trap_shrug: { primary: ["traps"], synergists: ["forearm"] },

  triceps_compound: { primary: ["triceps"], synergists: ["chest", "front_delt"] },
  triceps_pushdown: { primary: ["triceps"], synergists: [] },
  triceps_overhead: { primary: ["triceps"], synergists: [] },

  vertical_pull: { primary: ["back"], synergists: ["biceps", "forearm"] },
  horizontal_pull_row: { primary: ["back"], synergists: ["biceps", "forearm", "rear_delt"] },
  lat_isolation: { primary: ["back"], synergists: [] },
  lower_back_extension: { primary: ["lower_back"], synergists: ["glutes", "hamstrings"] },

  biceps_curl_standard: { primary: ["biceps"], synergists: ["forearm"] },
  biceps_curl_strict: { primary: ["biceps"], synergists: ["forearm"] },
  biceps_brachialis: { primary: ["biceps", "forearm"], synergists: [] },
  forearm_grip: { primary: ["forearm"], synergists: [] },

  knee_dominant_compound: { primary: ["quads", "glutes"], synergists: ["core"] },
  unilateral_leg: { primary: ["quads", "glutes"], synergists: ["core"] },
  quad_isolation: { primary: ["quads"], synergists: [] },
  hip_hinge_compound: { primary: ["hamstrings", "glutes"], synergists: ["lower_back", "forearm"] },
  hamstring_isolation: { primary: ["hamstrings"], synergists: [] },
  glute_isolation: { primary: ["glutes"], synergists: [] },
  adductor_abductor: { primary: ["hips"], synergists: [] },
  calf_isolation: { primary: ["calves"], synergists: [] },

  core_flexion: { primary: ["core"], synergists: [] },
  core_anti_extension: { primary: ["core"], synergists: [] },
  core_rotation: { primary: ["core"], synergists: [] },
  full_body_carry_power: { primary: ["quads", "glutes", "back"], synergists: ["core", "forearm", "traps"] },
  cardio_conditioning: { primary: ["cardio"], synergists: [] },
};

function inferFatigueProfileFallback(muscleGroup: string | null): FatigueProfile {
  const norm = (muscleGroup || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (norm.includes("nguc")) return { primary: ["chest"], synergists: [] };
  if (norm.includes("vai")) return { primary: ["side_delt"], synergists: [] };
  if (norm.includes("tay sau")) return { primary: ["triceps"], synergists: [] };
  if (norm.includes("lung") || norm.includes("xo")) return { primary: ["back"], synergists: [] };
  if (norm.includes("tay truoc")) return { primary: ["biceps"], synergists: [] };
  if (norm.includes("dui truoc")) return { primary: ["quads"], synergists: [] };
  if (norm.includes("dui sau")) return { primary: ["hamstrings"], synergists: [] };
  if (norm.includes("mong")) return { primary: ["glutes"], synergists: [] };
  if (norm.includes("bap chan")) return { primary: ["calves"], synergists: [] };
  if (norm.includes("bung") || norm.includes("lien suon")) return { primary: ["core"], synergists: [] };
  return { primary: [], synergists: [] };
}

export function getFatigueProfile(movementPattern: string, muscleGroup: string | null): FatigueProfile {
  return PATTERN_FATIGUE_MAP[movementPattern] ?? inferFatigueProfileFallback(muscleGroup);
}

function hasOverlap(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const setB = new Set(b);
  return a.some((item) => setB.has(item));
}

function isCompoundTier(tier: ExerciseTier): boolean {
  return tier === "primary_compound" || tier === "secondary_compound";
}

export function planBusyExerciseDeferral({
  exercises,
  busyExerciseId,
  recentlyBusyIds = [],
}: {
  exercises: SessionExerciseNode[];
  busyExerciseId: string;
  recentlyBusyIds?: string[];
}): BusyDeferralPlan | null {
  const sorted = [...exercises].sort((a, b) => a.orderIndex - b.orderIndex);
  const busyIndex = sorted.findIndex((item) => item.id === busyExerciseId);
  if (busyIndex < 0) {
    return null;
  }

  const busy = sorted[busyIndex];
  if (busy.isCompleted) {
    return null;
  }

  const candidates = sorted.filter((item) => item.id !== busy.id && !item.isCompleted);
  if (candidates.length === 0) {
    return null;
  }

  const recentlyBusySet = new Set(recentlyBusyIds);
  const busyProfile = getFatigueProfile(busy.movementPattern, busy.muscleGroup);
  const busyIsCompound = isCompoundTier(busy.exerciseTier);

  let bestScore = -Infinity;
  let bestCandidate = candidates[0];
  let bestIndependent = false;

  for (const candidate of candidates) {
    const candidateIndex = sorted.findIndex((item) => item.id === candidate.id);
    const cProfile = getFatigueProfile(candidate.movementPattern, candidate.muscleGroup);
    const cIsCompound = isCompoundTier(candidate.exerciseTier);

    const primaryOverlap = hasOverlap(cProfile.primary, busyProfile.primary);
    const synergistPreFatigue = hasOverlap(cProfile.primary, busyProfile.synergists);
    const reverseSynergistOverlap = hasOverlap(cProfile.synergists, busyProfile.synergists);
    const isIndependent = !primaryOverlap && !synergistPreFatigue && !reverseSynergistOverlap;

    let score = 0;

    if (recentlyBusySet.has(candidate.id)) {
      score -= 500;
    }

    if (busyIsCompound && synergistPreFatigue) {
      score += cIsCompound ? -55 : -140;
    } else if (busyIsCompound && !cIsCompound && primaryOverlap) {
      score -= 95;
    } else if (busyIsCompound && reverseSynergistOverlap) {
      score -= 25;
    }

    if (isIndependent) {
      score += cIsCompound ? 65 : 60;
    } else if (cIsCompound) {
      score += candidate.exerciseTier === "primary_compound" ? 50 : 35;
    }

    if (candidate.equipment !== busy.equipment) {
      score += 12;
    }

    if (candidate.completedSets > 0) {
      score += 15;
    }

    score -= Math.abs(candidateIndex - busyIndex) * 5;

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = candidate;
      bestIndependent = isIndependent;
    }
  }

  // Insert chosen exercise immediately BEFORE busy so the user returns to busy right after completing chosen.
  const withoutChosen = sorted.filter((item) => item.id !== bestCandidate.id);
  const newBusyIndex = withoutChosen.findIndex((item) => item.id === busy.id);
  const reordered = [
    ...withoutChosen.slice(0, newBusyIndex),
    bestCandidate,
    ...withoutChosen.slice(newBusyIndex),
  ];

  let reason: string;
  if (bestIndependent) {
    reason = `Tạm tập ${bestCandidate.name} (không tốn lực cho ${busy.name}), xong sẽ quay lại ngay.`;
  } else if (isCompoundTier(bestCandidate.exerciseTier)) {
    reason = `Tạm sang ${bestCandidate.name} để giữ thứ tự nặng trước nhẹ sau, xong sẽ quay lại ${busy.name} ngay.`;
  } else {
    reason = `Tạm tập ${bestCandidate.name}, xong sẽ quay lại ${busy.name} ngay.`;
  }

  return {
    chosenExercise: bestCandidate,
    reorderedIds: reordered.map((item) => item.id),
    reason,
  };
}
