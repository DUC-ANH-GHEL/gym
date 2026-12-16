export type RotationMode = "STATIC" | "PLAN_ROTATION" | "EXERCISE_ROTATION" | "HYBRID";
export type PlanOrderMode = "SEQUENTIAL" | "SHUFFLED";
export type ExerciseSource = "PLANS_ONLY" | "PLANS_THEN_CATALOG" | "CATALOG";
export type VariationIntensity = "CONSERVATIVE" | "BALANCED" | "VARIETY";
export type ExerciseTier = "primary_compound" | "secondary_compound" | "isolation";

export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type CatalogExerciseNode = {
  id: string;
  slug: string;
  name: string;
  muscleGroup: string | null;
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: string;
  defaultWeightKg: number | null;
  imageUrl?: string | null;
  animationUrl?: string | null;
  sortOrder?: number;
};

export type PlanSetNode = {
  setIndex: number;
  intensityPercent: number | null;
  targetReps: number | null;
  targetWeightKg: number | null;
};

export type PlanExerciseNode = {
  catalogItemId: string;
  orderIndex: number;
  isPinned: boolean;
  note: string | null;
  sets: PlanSetNode[];
};

export type PlanDayNode = {
  dayOfWeek: number;
  title: string;
  isRestDay: boolean;
  exercises: PlanExerciseNode[];
};

export type UserPlanNode = {
  id: string;
  name: string;
  isActiveInRotation: boolean;
  rotationOrder: number;
  days: PlanDayNode[];
};

export type WeekHistorySnapshot = {
  weekKey: string;
  sourcePlanId: string | null;
  days: {
    dayOfWeek: number;
    title: string;
    isRestDay: boolean;
    catalogItemIds: string[];
  }[];
};

export type RotationConfigInput = {
  userId: string;
  mode: RotationMode;
  planOrderMode: PlanOrderMode;
  weeksPerPlan: number;
  exerciseSource: ExerciseSource;
  variationIntensity: VariationIntensity;
  avoidSameWeekDuplicates: boolean;
  avoidLastWeekSameDay: boolean;
  allowDayShuffle: boolean;
  autoRotateWeekly: boolean;
  currentPlanId: string | null;
  weeksOnCurrentPlan: number;
  rotationCursor: number;
  shuffleSeed: number;
};

export type GeneratedDayExercise = {
  catalogItemId: string;
  originalCatalogItemId: string;
  name: string;
  muscleGroup: string | null;
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: string;
  orderIndex: number;
  isPinned: boolean;
  wasSwapped: boolean;
  swapReason: string | null;
  note: string | null;
  sets: PlanSetNode[];
};

export type GeneratedDay = {
  dayOfWeek: number;
  sourceDayOfWeek: number;
  title: string;
  isRestDay: boolean;
  exercises: GeneratedDayExercise[];
};

export type GeneratedWeekResult = {
  weekKey: string;
  sourcePlanId: string | null;
  sourcePlanName: string;
  nextCursor: number;
  nextWeeksOnCurrentPlan: number;
  days: GeneratedDay[];
  stats: {
    swappedCount: number;
    sameWeekDuplicateCount: number;
    sameDayLastWeekRepeatCount: number;
    dayShuffled: boolean;
  };
};

export type SwapSuggestion = {
  catalogItemId: string;
  name: string;
  muscleGroup: string | null;
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: string;
  imageUrl: string | null;
  animationUrl: string | null;
  score: number;
  reasons: string[];
};

const DEFAULT_SET_TEMPLATE = [
  { intensityPercent: 70, targetReps: 12 },
  { intensityPercent: 80, targetReps: 10 },
  { intensityPercent: 90, targetReps: 8 },
  { intensityPercent: 90, targetReps: 8 },
] as const;

export function hashStringToUnit(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

export function isTierCompatible(sourceTier: ExerciseTier, candidateTier: ExerciseTier): boolean {
  if (sourceTier === "primary_compound") {
    return candidateTier === "primary_compound" || candidateTier === "secondary_compound";
  }

  if (sourceTier === "secondary_compound") {
    return candidateTier === "secondary_compound" || candidateTier === "primary_compound";
  }

  return candidateTier === "isolation";
}

const DAY_FULL_LABELS: Record<number, string> = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

export function rewriteDayTitleForWeekday(originalTitle: string, newDayOfWeek: number): string {
  const dayLabel = DAY_FULL_LABELS[newDayOfWeek] ?? `Thứ ${newDayOfWeek + 1}`;
  const stripped = originalTitle.replace(/^(Thứ\s+[2-7]|Chủ\s+nhật)\s*[-·:]\s*/i, "").trim();
  return stripped ? `${dayLabel} - ${stripped}` : dayLabel;
}

function getRecoveryFamily(muscleGroup: string | null | undefined, movementPattern?: string): string {
  if (
    movementPattern?.startsWith("knee_") ||
    movementPattern?.startsWith("unilateral_leg") ||
    movementPattern?.startsWith("quad_") ||
    movementPattern?.startsWith("hip_hinge") ||
    movementPattern?.startsWith("hamstring_") ||
    movementPattern?.startsWith("glute_") ||
    movementPattern === "adductor_abductor" ||
    movementPattern === "calf_isolation"
  ) {
    return "lower";
  }

  if (movementPattern?.startsWith("horizontal_press") || movementPattern === "chest_isolation_fly") {
    return "chest";
  }

  if (
    movementPattern === "vertical_pull" ||
    movementPattern === "horizontal_pull_row" ||
    movementPattern === "lat_isolation" ||
    movementPattern === "trap_shrug" ||
    movementPattern === "lower_back_extension"
  ) {
    return "back";
  }

  if (
    movementPattern === "vertical_press" ||
    movementPattern === "lateral_delt_isolation" ||
    movementPattern === "front_delt_isolation" ||
    movementPattern === "rear_delt_isolation"
  ) {
    return "shoulders";
  }

  if (
    movementPattern?.startsWith("biceps_") ||
    movementPattern?.startsWith("triceps_") ||
    movementPattern === "forearm_grip"
  ) {
    return "arms";
  }

  if (movementPattern?.startsWith("core_")) {
    return "core";
  }

  const norm = (muscleGroup || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (norm.includes("dui") || norm.includes("mong") || norm.includes("chan") || norm.includes("bap chan")) {
    return "lower";
  }
  if (norm.includes("nguc")) return "chest";
  if (norm.includes("lung") || norm.includes("xo") || norm.includes("cau vai")) return "back";
  if (norm.includes("vai")) return "shoulders";
  if (norm.includes("tay")) return "arms";
  if (norm.includes("bung") || norm.includes("lien suon")) return "core";

  return norm || "general";
}

function summarizeMajorFamilies(familyCounts: Map<string, number>): Set<string> {
  const major = new Set<string>();
  for (const [family, count] of familyCounts.entries()) {
    if (count >= 2) {
      major.add(family);
    }
  }
  if (major.size > 0) {
    return major;
  }
  return new Set(familyCounts.keys());
}

function getDayPrimaryFamilies(day: PlanDayNode, catalogById: Map<string, CatalogExerciseNode>): Set<string> {
  const counts = new Map<string, number>();
  for (const exercise of day.exercises) {
    const item = catalogById.get(exercise.catalogItemId);
    if (!item) continue;
    const family = getRecoveryFamily(item.muscleGroup, item.movementPattern);
    if (family !== "core") {
      counts.set(family, (counts.get(family) ?? 0) + 1);
    }
  }
  return summarizeMajorFamilies(counts);
}

function getCatalogIdsPrimaryFamilies(catalogItemIds: string[], catalogById: Map<string, CatalogExerciseNode>): Set<string> {
  const counts = new Map<string, number>();
  for (const id of catalogItemIds) {
    const item = catalogById.get(id);
    if (!item) continue;
    const family = getRecoveryFamily(item.muscleGroup, item.movementPattern);
    if (family !== "core") {
      counts.set(family, (counts.get(family) ?? 0) + 1);
    }
  }
  return summarizeMajorFamilies(counts);
}

function countAdjacentOverlap(
  dayOrderSlots: { dayOfWeek: number; families: Set<string> }[],
): number {
  const byDow = new Map(dayOrderSlots.map((slot) => [slot.dayOfWeek, slot.families]));
  let penalty = 0;

  for (let i = 0; i < DAY_ORDER.length; i += 1) {
    const a = byDow.get(DAY_ORDER[i]);
    if (!a || a.size === 0) continue;

    // Distance 1 (consecutive days around the 7-day circle): never stack same big muscle group
    const next1 = byDow.get(DAY_ORDER[(i + 1) % DAY_ORDER.length]);
    if (next1 && next1.size > 0) {
      for (const family of a) {
        if (next1.has(family)) {
          penalty += family === "lower" ? 6 : family === "chest" || family === "back" ? 4 : 2;
        }
      }
    }

    // Distance 2 (48h spacing): prefer 72h spacing for major muscle groups when possible
    const next2 = byDow.get(DAY_ORDER[(i + 2) % DAY_ORDER.length]);
    if (next2 && next2.size > 0) {
      for (const family of a) {
        if (next2.has(family)) {
          penalty += family === "lower" ? 2.5 : family === "chest" || family === "back" ? 1.5 : 0.5;
        }
      }
    }
  }

  return penalty;
}

function generatePermutations<T>(items: T[]): T[][] {
  if (items.length <= 1) {
    return [items];
  }

  const results: T[][] = [];

  function permute(current: T[], remaining: T[]) {
    if (results.length >= 720) return;
    if (remaining.length === 0) {
      results.push(current);
      return;
    }
    for (let i = 0; i < remaining.length; i += 1) {
      permute([...current, remaining[i]], [...remaining.slice(0, i), ...remaining.slice(i + 1)]);
    }
  }

  permute([], items);
  return results;
}

export function selectPlanForWeek({
  plans,
  config,
  weekKey,
  lastWeekPlanId,
  advancePlan,
}: {
  plans: UserPlanNode[];
  config: RotationConfigInput;
  weekKey: string;
  lastWeekPlanId: string | null;
  advancePlan: boolean;
}): {
  selectedPlan: UserPlanNode | null;
  nextCursor: number;
  nextWeeksOnCurrentPlan: number;
} {
  if (plans.length === 0) {
    return { selectedPlan: null, nextCursor: 0, nextWeeksOnCurrentPlan: 0 };
  }

  const sortedAll = [...plans].sort((a, b) => a.rotationOrder - b.rotationOrder || a.id.localeCompare(b.id));
  const activePlans = sortedAll.filter((plan) => plan.isActiveInRotation);
  const pool = activePlans.length > 0 ? activePlans : sortedAll;

  if (config.mode === "STATIC" || config.mode === "EXERCISE_ROTATION" || pool.length === 1) {
    const current = pool.find((plan) => plan.id === config.currentPlanId) ?? pool[0];
    return {
      selectedPlan: current,
      nextCursor: Math.max(0, pool.findIndex((plan) => plan.id === current.id)),
      nextWeeksOnCurrentPlan: 1,
    };
  }

  const currentIndex = Math.max(0, pool.findIndex((plan) => plan.id === config.currentPlanId));
  const weeksPerPlan = Math.max(1, Math.min(4, config.weeksPerPlan || 1));

  if (!advancePlan) {
    const current = pool.find((plan) => plan.id === config.currentPlanId) ?? pool[config.rotationCursor % pool.length] ?? pool[0];
    return {
      selectedPlan: current,
      nextCursor: Math.max(0, pool.findIndex((plan) => plan.id === current.id)),
      nextWeeksOnCurrentPlan: Math.max(1, config.weeksOnCurrentPlan || 1),
    };
  }

  const currentPlanExists = Boolean(config.currentPlanId && pool.some((plan) => plan.id === config.currentPlanId));

  if (currentPlanExists && config.weeksOnCurrentPlan > 0 && config.weeksOnCurrentPlan < weeksPerPlan) {
    const stayPlan = pool[currentIndex];
    return {
      selectedPlan: stayPlan,
      nextCursor: currentIndex,
      nextWeeksOnCurrentPlan: config.weeksOnCurrentPlan + 1,
    };
  }

  if (config.planOrderMode === "SHUFFLED" && pool.length >= 2) {
    const candidates = pool.filter((plan) => plan.id !== (lastWeekPlanId ?? config.currentPlanId));
    const pickPool = candidates.length > 0 ? candidates : pool;
    const scored = [...pickPool].sort((a, b) => {
      const scoreA = hashStringToUnit(`${config.userId}:${weekKey}:plan:${config.shuffleSeed}:${a.id}`);
      const scoreB = hashStringToUnit(`${config.userId}:${weekKey}:plan:${config.shuffleSeed}:${b.id}`);
      return scoreB - scoreA;
    });
    const chosen = scored[0];
    return {
      selectedPlan: chosen,
      nextCursor: Math.max(0, pool.findIndex((plan) => plan.id === chosen.id)),
      nextWeeksOnCurrentPlan: 1,
    };
  }

  const nextCursor = currentPlanExists ? (currentIndex + 1) % pool.length : 0;
  return {
    selectedPlan: pool[nextCursor],
    nextCursor,
    nextWeeksOnCurrentPlan: 1,
  };
}

export function shuffleTrainingDaysSafely({
  days,
  userId,
  weekKey,
  shuffleSeed,
  previousWeekDays,
  catalogById,
}: {
  days: PlanDayNode[];
  userId: string;
  weekKey: string;
  shuffleSeed: number;
  previousWeekDays: { dayOfWeek: number; title: string; catalogItemIds: string[] }[];
  catalogById: Map<string, CatalogExerciseNode>;
}): { mappedDays: { dayOfWeek: number; sourceDay: PlanDayNode }[]; dayShuffled: boolean } {
  const byDow = new Map(days.map((day) => [day.dayOfWeek, day]));
  const orderedDays = DAY_ORDER.map(
    (dayOfWeek) => byDow.get(dayOfWeek) ?? { dayOfWeek, title: "Nghỉ", isRestDay: true, exercises: [] },
  );

  const trainingSlots = orderedDays.filter((day) => !day.isRestDay && day.exercises.length > 0);
  if (trainingSlots.length <= 1 || trainingSlots.length > 6) {
    return {
      mappedDays: orderedDays.map((day) => ({ dayOfWeek: day.dayOfWeek, sourceDay: day })),
      dayShuffled: false,
    };
  }

  const prevTitleByDow = new Map(previousWeekDays.map((day) => [day.dayOfWeek, day.title]));
  const prevFamiliesByDow = new Map(
    previousWeekDays.map((day) => [day.dayOfWeek, getCatalogIdsPrimaryFamilies(day.catalogItemIds, catalogById)]),
  );
  const permutations = generatePermutations(trainingSlots);

  let bestScore = -Infinity;
  let bestPerm = trainingSlots;

  for (const perm of permutations) {
    const slotAssignments = orderedDays.map((day) => {
      if (day.isRestDay || day.exercises.length === 0) {
        return { dayOfWeek: day.dayOfWeek, families: new Set<string>(), sourceDay: day };
      }
      const permIndex = trainingSlots.findIndex((slot) => slot.dayOfWeek === day.dayOfWeek);
      const assigned = perm[permIndex];
      return {
        dayOfWeek: day.dayOfWeek,
        families: getDayPrimaryFamilies(assigned, catalogById),
        sourceDay: assigned,
      };
    });

    const overlapPenalty = countAdjacentOverlap(slotAssignments);
    let unchangedCount = 0;
    let sameTitleAsLastWeekCount = 0;
    let sameFamilyAsLastWeekPenalty = 0;

    for (const assignment of slotAssignments) {
      if (assignment.sourceDay.exercises.length === 0) continue;
      if (assignment.sourceDay.dayOfWeek === assignment.dayOfWeek) {
        unchangedCount += 1;
      }
      if (prevTitleByDow.get(assignment.dayOfWeek) === assignment.sourceDay.title) {
        sameTitleAsLastWeekCount += 1;
      }
      const prevFams = prevFamiliesByDow.get(assignment.dayOfWeek);
      if (prevFams && prevFams.size > 0) {
        for (const fam of assignment.families) {
          if (prevFams.has(fam)) {
            sameFamilyAsLastWeekPenalty += fam === "lower" ? 80 : 50;
          }
        }
      }
    }

    const permKey = perm.map((day) => day.dayOfWeek).join(",");
    const tie = hashStringToUnit(`${userId}:${weekKey}:dayshuffle:${shuffleSeed}:${permKey}`);
    const score =
      -overlapPenalty * 100 -
      sameFamilyAsLastWeekPenalty -
      sameTitleAsLastWeekCount * 20 -
      unchangedCount * 5 +
      tie;

    if (score > bestScore) {
      bestScore = score;
      bestPerm = perm;
    }
  }

  let dayShuffled = false;
  const mappedDays = orderedDays.map((day) => {
    if (day.isRestDay || day.exercises.length === 0) {
      return { dayOfWeek: day.dayOfWeek, sourceDay: day };
    }
    const slotIdx = trainingSlots.findIndex((slot) => slot.dayOfWeek === day.dayOfWeek);
    const assigned = bestPerm[slotIdx];
    if (assigned.dayOfWeek !== day.dayOfWeek) {
      dayShuffled = true;
    }
    return { dayOfWeek: day.dayOfWeek, sourceDay: assigned };
  });

  return { mappedDays, dayShuffled };
}

function buildFallbackSets(defaultWeightKg: number | null): PlanSetNode[] {
  return DEFAULT_SET_TEMPLATE.map((plan, index) => ({
    setIndex: index,
    intensityPercent: plan.intensityPercent,
    targetReps: plan.targetReps,
    targetWeightKg: defaultWeightKg,
  }));
}

function hasMedia(item: CatalogExerciseNode) {
  const img = item.imageUrl?.trim() || "";
  const hasRealImg = Boolean(img && img !== "/exercise-placeholder.png");
  const hasAnim = Boolean(item.animationUrl?.trim());
  return hasRealImg && hasAnim;
}

function buildBalancedRosterIds({
  candidates,
  sourceId,
  planPoolIds,
  userHistoryIds,
  userId,
  patternKey,
}: {
  candidates: CatalogExerciseNode[];
  sourceId: string;
  planPoolIds: Set<string>;
  userHistoryIds: Set<string>;
  userId: string;
  patternKey: string;
}): Set<string> {
  if (candidates.length <= 4) {
    return new Set(candidates.map((c) => c.id));
  }

  const ranked = [...candidates].sort((a, b) => {
    const scoreOf = (item: CatalogExerciseNode) =>
      (item.id === sourceId ? 1000 : 0) +
      (planPoolIds.has(item.id) ? 300 : 0) +
      (userHistoryIds.has(item.id) ? 150 : 0) +
      (hasMedia(item) ? 40 : 0) +
      hashStringToUnit(`${userId}:roster:${patternKey}:${item.id}`) * 20;
    return scoreOf(b) - scoreOf(a);
  });

  const keep = new Set<string>([sourceId]);
  const seenEquipments = new Set<string>();

  for (const item of ranked) {
    if (keep.size >= 4) break;
    if (!seenEquipments.has(item.equipment) || keep.size < 3) {
      keep.add(item.id);
      seenEquipments.add(item.equipment);
    }
  }

  for (const item of ranked) {
    if (keep.size >= 4) break;
    keep.add(item.id);
  }

  return keep;
}

export function generateWeeklySchedule({
  weekKey,
  plans,
  catalog,
  config,
  recentWeeks = [],
  userHistoryWeightByCatalogId = new Map<string, number>(),
  advancePlan = false,
}: {
  weekKey: string;
  plans: UserPlanNode[];
  catalog: CatalogExerciseNode[];
  config: RotationConfigInput;
  recentWeeks?: WeekHistorySnapshot[];
  userHistoryWeightByCatalogId?: Map<string, number>;
  advancePlan?: boolean;
}): GeneratedWeekResult {
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  const planPoolIds = new Set<string>();
  for (const plan of plans) {
    for (const day of plan.days) {
      for (const exercise of day.exercises) {
        planPoolIds.add(exercise.catalogItemId);
      }
    }
  }

  const priorWeeks = recentWeeks.filter((w) => w.weekKey !== weekKey);
  const lastWeek = priorWeeks[0] ?? null;
  const twoWeeksAgo = priorWeeks[1] ?? null;

  const lastWeekSameDayMap = new Map<number, Set<string>>();
  const lastWeekAnyDayIds = new Set<string>();
  if (lastWeek) {
    for (const day of lastWeek.days) {
      lastWeekSameDayMap.set(day.dayOfWeek, new Set(day.catalogItemIds));
      for (const id of day.catalogItemIds) {
        lastWeekAnyDayIds.add(id);
      }
    }
  }

  const twoWeeksAgoIds = new Set<string>();
  if (twoWeeksAgo) {
    for (const day of twoWeeksAgo.days) {
      for (const id of day.catalogItemIds) {
        twoWeeksAgoIds.add(id);
      }
    }
  }

  const userHistoryIds = new Set<string>(userHistoryWeightByCatalogId.keys());

  const { selectedPlan, nextCursor, nextWeeksOnCurrentPlan } = selectPlanForWeek({
    plans,
    config,
    weekKey,
    lastWeekPlanId: lastWeek?.sourcePlanId ?? null,
    advancePlan,
  });

  if (!selectedPlan) {
    return {
      weekKey,
      sourcePlanId: null,
      sourcePlanName: "Chưa có lịch",
      nextCursor: 0,
      nextWeeksOnCurrentPlan: 0,
      days: DAY_ORDER.map((dayOfWeek) => ({
        dayOfWeek,
        sourceDayOfWeek: dayOfWeek,
        title: "Nghỉ",
        isRestDay: true,
        exercises: [],
      })),
      stats: {
        swappedCount: 0,
        sameWeekDuplicateCount: 0,
        sameDayLastWeekRepeatCount: 0,
        dayShuffled: false,
      },
    };
  }

  const shouldShuffleDays =
    config.allowDayShuffle && (config.mode === "EXERCISE_ROTATION" || config.mode === "HYBRID");

  const { mappedDays, dayShuffled } = shouldShuffleDays
    ? shuffleTrainingDaysSafely({
        days: selectedPlan.days,
        userId: config.userId,
        weekKey,
        shuffleSeed: config.shuffleSeed,
        previousWeekDays: lastWeek?.days ?? [],
        catalogById,
      })
    : {
        mappedDays: DAY_ORDER.map((dayOfWeek) => {
          const found = selectedPlan.days.find((d) => d.dayOfWeek === dayOfWeek);
          return {
            dayOfWeek,
            sourceDay: found ?? { dayOfWeek, title: "Nghỉ", isRestDay: true, exercises: [] },
          };
        }),
        dayShuffled: false,
      };

  const usedInWeekIds = new Set<string>();
  const patternEquipmentsInWeek = new Map<string, Set<string>>();
  let swappedCount = 0;
  let sameWeekDuplicateCount = 0;
  let sameDayLastWeekRepeatCount = 0;

  const generatedDays: GeneratedDay[] = [];

  for (const { dayOfWeek, sourceDay } of mappedDays) {
    if (sourceDay.isRestDay || sourceDay.exercises.length === 0) {
      generatedDays.push({
        dayOfWeek,
        sourceDayOfWeek: sourceDay.dayOfWeek,
        title: sourceDay.title,
        isRestDay: sourceDay.isRestDay,
        exercises: [],
      });
      continue;
    }

    const usedInDayIds = new Set<string>();
    const lastWeekSameDayIds = lastWeekSameDayMap.get(dayOfWeek) ?? new Set<string>();
    const sortedSourceExercises = [...sourceDay.exercises].sort((a, b) => a.orderIndex - b.orderIndex);
    const dayExercises: GeneratedDayExercise[] = [];

    for (const [orderIndex, sourceExercise] of sortedSourceExercises.entries()) {
      const sourceItem = catalogById.get(sourceExercise.catalogItemId);
      if (!sourceItem) {
        continue;
      }

      const alreadyUsedThisWeek = usedInWeekIds.has(sourceItem.id);
      const isStaticMode = config.mode === "STATIC";
      const isPlanOnlyMode = config.mode === "PLAN_ROTATION";

      const mustDeduplicateSameWeek = config.avoidSameWeekDuplicates && alreadyUsedThisWeek && !isStaticMode;
      const keepFixed =
        isStaticMode ||
        (isPlanOnlyMode && !mustDeduplicateSameWeek) ||
        (sourceExercise.isPinned && !mustDeduplicateSameWeek) ||
        (config.variationIntensity === "CONSERVATIVE" &&
          sourceItem.exerciseTier === "primary_compound" &&
          !mustDeduplicateSameWeek);

      let chosenItem = sourceItem;
      let swapReason: string | null = null;

      if (!keepFixed) {
        const byPattern = catalog.filter(
          (candidate) =>
            !usedInDayIds.has(candidate.id) &&
            candidate.movementPattern === sourceItem.movementPattern &&
            isTierCompatible(sourceItem.exerciseTier, candidate.exerciseTier) &&
            (config.exerciseSource !== "PLANS_ONLY" || planPoolIds.has(candidate.id) || candidate.id === sourceItem.id),
        );

        const byMuscleFallback =
          byPattern.length > 0
            ? byPattern
            : catalog.filter(
                (candidate) =>
                  !usedInDayIds.has(candidate.id) &&
                  candidate.muscleGroup &&
                  candidate.muscleGroup === sourceItem.muscleGroup &&
                  isTierCompatible(sourceItem.exerciseTier, candidate.exerciseTier) &&
                  (config.exerciseSource !== "PLANS_ONLY" || planPoolIds.has(candidate.id) || candidate.id === sourceItem.id),
              );

        let eligible = byMuscleFallback.length > 0 ? byMuscleFallback : [sourceItem];

        if (config.variationIntensity === "BALANCED" && eligible.length > 4) {
          const rosterIds = buildBalancedRosterIds({
            candidates: eligible,
            sourceId: sourceItem.id,
            planPoolIds,
            userHistoryIds,
            userId: config.userId,
            patternKey: sourceItem.movementPattern,
          });
          const focused = eligible.filter((item) => rosterIds.has(item.id));
          if (focused.length > 0) {
            eligible = focused;
          }
        }

        const usedEquipments = patternEquipmentsInWeek.get(sourceItem.movementPattern) ?? new Set<string>();

        let bestScore = -Infinity;
        let bestCandidate = sourceItem;

        for (const candidate of eligible) {
          let score = 0;

          if (config.avoidSameWeekDuplicates && usedInWeekIds.has(candidate.id)) {
            score -= 1000;
          }

          if (config.avoidLastWeekSameDay && lastWeekSameDayIds.has(candidate.id)) {
            score -= 400;
          }

          if (lastWeekAnyDayIds.has(candidate.id)) {
            score -= 160;
          }

          if (config.variationIntensity === "VARIETY" && twoWeeksAgoIds.has(candidate.id)) {
            score -= 60;
          }

          if (config.exerciseSource === "PLANS_THEN_CATALOG" && planPoolIds.has(candidate.id)) {
            score += 80;
          }

          if (!usedEquipments.has(candidate.equipment) && usedEquipments.size > 0) {
            score += 40;
          }

          if (config.variationIntensity === "BALANCED" && userHistoryIds.has(candidate.id)) {
            score += 20;
          }

          if (hasMedia(candidate)) {
            score += 15;
          }

          // Slightly encourage variation on non-pinned slots when source wasn't already unique
          if (candidate.id !== sourceItem.id) {
            score += 5;
          }

          score +=
            hashStringToUnit(
              `${config.userId}:${weekKey}:${dayOfWeek}:${orderIndex}:${config.shuffleSeed}:${candidate.id}`,
            ) * 10;

          if (score > bestScore) {
            bestScore = score;
            bestCandidate = candidate;
          }
        }

        chosenItem = bestCandidate;
        if (chosenItem.id !== sourceItem.id) {
          if (alreadyUsedThisWeek) {
            swapReason = "Đổi bài tránh trùng buổi khác trong tuần";
          } else if (lastWeekSameDayIds.has(sourceItem.id)) {
            swapReason = "Đổi biến thể tránh lặp tuần trước";
          } else {
            swapReason = "Xoay biến thể tương đương chuẩn nhóm cơ";
          }
        }
      }

      if (usedInWeekIds.has(chosenItem.id)) {
        sameWeekDuplicateCount += 1;
      }
      if (lastWeekSameDayIds.has(chosenItem.id)) {
        sameDayLastWeekRepeatCount += 1;
      }

      usedInDayIds.add(chosenItem.id);
      usedInWeekIds.add(chosenItem.id);
      const equipSet = patternEquipmentsInWeek.get(chosenItem.movementPattern) ?? new Set<string>();
      equipSet.add(chosenItem.equipment);
      patternEquipmentsInWeek.set(chosenItem.movementPattern, equipSet);

      const wasSwapped = chosenItem.id !== sourceItem.id;
      if (wasSwapped) {
        swappedCount += 1;
      }

      const sourceSets =
        sourceExercise.sets.length > 0 ? sourceExercise.sets : buildFallbackSets(chosenItem.defaultWeightKg ?? null);
      const knownTargetWeight = userHistoryWeightByCatalogId.get(chosenItem.id) ?? chosenItem.defaultWeightKg ?? null;

      const resolvedSets = sourceSets.map((set) => ({
        setIndex: set.setIndex,
        intensityPercent: set.intensityPercent,
        targetReps: set.targetReps,
        targetWeightKg: wasSwapped ? knownTargetWeight : (set.targetWeightKg ?? knownTargetWeight),
      }));

      dayExercises.push({
        catalogItemId: chosenItem.id,
        originalCatalogItemId: sourceItem.id,
        name: chosenItem.name,
        muscleGroup: chosenItem.muscleGroup,
        movementPattern: chosenItem.movementPattern,
        exerciseTier: chosenItem.exerciseTier,
        equipment: chosenItem.equipment,
        orderIndex,
        isPinned: sourceExercise.isPinned,
        wasSwapped,
        swapReason,
        note: sourceExercise.note,
        sets: resolvedSets,
      });
    }

    generatedDays.push({
      dayOfWeek,
      sourceDayOfWeek: sourceDay.dayOfWeek,
      title:
        sourceDay.dayOfWeek !== dayOfWeek
          ? rewriteDayTitleForWeekday(sourceDay.title, dayOfWeek)
          : sourceDay.title,
      isRestDay: false,
      exercises: dayExercises,
    });
  }

  return {
    weekKey,
    sourcePlanId: selectedPlan.id,
    sourcePlanName: selectedPlan.name,
    nextCursor,
    nextWeeksOnCurrentPlan,
    days: generatedDays,
    stats: {
      swappedCount,
      sameWeekDuplicateCount,
      sameDayLastWeekRepeatCount,
      dayShuffled,
    },
  };
}

export function suggestSwapOptionsForExercise({
  currentCatalogItemId,
  dayCatalogItemIds,
  weekCatalogItemIds,
  lastWeekSameDayIds = new Set<string>(),
  catalog,
}: {
  currentCatalogItemId: string;
  dayCatalogItemIds: Set<string>;
  weekCatalogItemIds: Set<string>;
  lastWeekSameDayIds?: Set<string>;
  catalog: CatalogExerciseNode[];
}): SwapSuggestion[] {
  const current = catalog.find((item) => item.id === currentCatalogItemId);
  if (!current) {
    return [];
  }

  const samePattern = catalog.filter(
    (item) =>
      item.id !== current.id &&
      !dayCatalogItemIds.has(item.id) &&
      item.movementPattern === current.movementPattern &&
      isTierCompatible(current.exerciseTier, item.exerciseTier),
  );

  const candidates =
    samePattern.length > 0
      ? samePattern
      : catalog.filter(
          (item) =>
            item.id !== current.id &&
            !dayCatalogItemIds.has(item.id) &&
            item.muscleGroup &&
            item.muscleGroup === current.muscleGroup &&
            isTierCompatible(current.exerciseTier, item.exerciseTier),
        );

  return candidates
    .map((item) => {
      const reasons: string[] = [];
      let score = 0;

      if (item.movementPattern === current.movementPattern) {
        score += 100;
        reasons.push("Cùng chuyển động");
      } else {
        reasons.push("Cùng nhóm cơ");
      }

      if (!weekCatalogItemIds.has(item.id)) {
        score += 60;
        reasons.push("Chưa tập tuần này");
      }

      if (!lastWeekSameDayIds.has(item.id)) {
        score += 20;
      }

      if (item.equipment !== current.equipment) {
        score += 25;
        reasons.push("Khác dụng cụ");
      }

      if (item.exerciseTier === current.exerciseTier) {
        score += 15;
      }

      if (hasMedia(item)) {
        score += 10;
      }

      return {
        catalogItemId: item.id,
        name: item.name,
        muscleGroup: item.muscleGroup,
        movementPattern: item.movementPattern,
        exerciseTier: item.exerciseTier,
        equipment: item.equipment,
        imageUrl: item.imageUrl ?? null,
        animationUrl: item.animationUrl ?? null,
        score,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 10);
}
