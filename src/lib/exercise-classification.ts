export type ExerciseTier = "primary_compound" | "secondary_compound" | "isolation";

export type EquipmentType =
  | "barbell"
  | "dumbbell"
  | "machine"
  | "cable"
  | "smith"
  | "bodyweight"
  | "kettlebell"
  | "other";

export type MovementPatternOption = {
  value: string;
  label: string;
};

export const MOVEMENT_PATTERNS: MovementPatternOption[] = [
  // Lower body
  { value: "knee_dominant_compound", label: "Đạp đùi / Squat (Compound)" },
  { value: "unilateral_leg", label: "Chân một bên (Lunge / Split Squat)" },
  { value: "quad_isolation", label: "Cô lập đùi trước" },
  { value: "hip_hinge_compound", label: "Gập hông / Deadlift (Hip Hinge)" },
  { value: "hamstring_isolation", label: "Cô lập đùi sau (Leg Curl)" },
  { value: "glute_isolation", label: "Cô lập mông (Thrust / Bridge / Kickback)" },
  { value: "adductor_abductor", label: "Khép / Dạng hông (Adductor / Abductor)" },
  { value: "calf_isolation", label: "Bắp chân / Cổ chân" },
  // Chest
  { value: "horizontal_press_flat", label: "Đẩy ngực ngang" },
  { value: "horizontal_press_incline", label: "Đẩy ngực trên" },
  { value: "horizontal_press_decline", label: "Đẩy ngực dưới / Dips" },
  { value: "chest_isolation_fly", label: "Ép ngực (Fly / Crossover)" },
  // Back
  { value: "vertical_pull", label: "Kéo dọc (Pull-up / Pulldown)" },
  { value: "horizontal_pull_row", label: "Kéo ngang (Row)" },
  { value: "lat_isolation", label: "Cô lập xô (Pullover / Straight-arm)" },
  { value: "lower_back_extension", label: "Lưng dưới (Back Extension)" },
  // Shoulders
  { value: "vertical_press", label: "Đẩy vai đứng/ngồi (OHP)" },
  { value: "lateral_delt_isolation", label: "Vai giữa (Lateral Raise)" },
  { value: "front_delt_isolation", label: "Vai trước (Front Raise)" },
  { value: "rear_delt_isolation", label: "Vai sau (Rear Delt / Face Pull)" },
  { value: "trap_shrug", label: "Cầu vai (Shrug)" },
  // Arms
  { value: "biceps_curl_standard", label: "Tay trước cơ bản (Curl)" },
  { value: "biceps_curl_strict", label: "Tay trước cô lập (Preacher / Spider / Incline)" },
  { value: "biceps_brachialis", label: "Cơ cánh tay / Hammer & Reverse Curl" },
  { value: "triceps_compound", label: "Tay sau đa khớp (Close Grip / Dip)" },
  { value: "triceps_pushdown", label: "Tay sau đẩy cáp (Pushdown)" },
  { value: "triceps_overhead", label: "Tay sau duỗi qua đầu / Nằm" },
  { value: "forearm_grip", label: "Cẳng tay & Lực nắm" },
  // Core & Conditioning
  { value: "core_flexion", label: "Bụng gập (Crunch / Leg Raise)" },
  { value: "core_anti_extension", label: "Bụng giữ trục (Plank / Ab Wheel / Dead Bug)" },
  { value: "core_rotation", label: "Cơ liên sườn / Xoay (Twist / Woodchop / Pallof)" },
  { value: "full_body_carry_power", label: "Toàn thân / Sức mạnh (Carry / Clean / Swing)" },
  { value: "cardio_conditioning", label: "Cardio / Sức bền" },
];

export const EXERCISE_TIERS: { value: ExerciseTier; label: string }[] = [
  { value: "primary_compound", label: "Compound chính" },
  { value: "secondary_compound", label: "Compound bổ trợ" },
  { value: "isolation", label: "Cô lập (Isolation)" },
];

export const EQUIPMENT_TYPES: { value: EquipmentType; label: string }[] = [
  { value: "barbell", label: "Barbell (Đòn tạ)" },
  { value: "dumbbell", label: "Dumbbell (Tạ đơn)" },
  { value: "machine", label: "Machine (Máy)" },
  { value: "cable", label: "Cable (Cáp)" },
  { value: "smith", label: "Smith Machine" },
  { value: "bodyweight", label: "Bodyweight" },
  { value: "kettlebell", label: "Kettlebell" },
  { value: "other", label: "Khác" },
];

const MOVEMENT_PATTERN_LABELS = new Map(MOVEMENT_PATTERNS.map((item) => [item.value, item.label]));
const EXERCISE_TIER_LABELS = new Map(EXERCISE_TIERS.map((item) => [item.value, item.label]));
const EQUIPMENT_LABELS = new Map(EQUIPMENT_TYPES.map((item) => [item.value, item.label]));

export function isValidMovementPattern(value: string | null | undefined): value is string {
  return Boolean(value && MOVEMENT_PATTERN_LABELS.has(value));
}

export function isValidExerciseTier(value: string | null | undefined): value is ExerciseTier {
  return Boolean(value && EXERCISE_TIER_LABELS.has(value as ExerciseTier));
}

export function isValidEquipment(value: string | null | undefined): value is EquipmentType {
  return Boolean(value && EQUIPMENT_LABELS.has(value as EquipmentType));
}

export function getMovementPatternLabel(pattern: string | null | undefined): string {
  if (!pattern) {
    return "Chưa phân loại";
  }

  return MOVEMENT_PATTERN_LABELS.get(pattern) ?? pattern;
}

export function getExerciseTierLabel(tier: string | null | undefined): string {
  if (!tier) {
    return "Chưa phân loại";
  }

  return EXERCISE_TIER_LABELS.get(tier as ExerciseTier) ?? tier;
}

export function getEquipmentLabel(equipment: string | null | undefined): string {
  if (!equipment) {
    return "Chưa rõ dụng cụ";
  }

  return EQUIPMENT_LABELS.get(equipment as EquipmentType) ?? equipment;
}

function normalizeText(value: string | null | undefined) {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function inferEquipment(text: string): EquipmentType {
  if (/\bsmith\b/.test(text)) return "smith";
  if (/\bcable\b|\bpulldown\b|\bpushdown\b|\bface pull\b|\bpull through\b|\bcrossover\b|\bwoodchop\b|\bpallof\b|\bseated cable row\b|\bstraight arm\b/.test(text)) {
    return "cable";
  }
  if (/\bkettlebell\b/.test(text)) return "kettlebell";
  if (
    /\bmachine\b|\bleg press\b|\bhack squat\b|\bv squat\b|\blever\b|\bsled\b|\bstanding calf\b|\bleg extension\b|\bleg curl\b|\bpec deck\b|\bseated calf\b|\bhip abduction\b|\bhip adduction\b|\bcaptains chair\b|\bglute ham raise\b|\btreadmill\b|\bair bike\b|\bstair climber\b|\browing machine\b|\bchest supported\b|\bt bar\b/.test(
      text,
    )
  ) {
    return "machine";
  }
  if (
    /\bdumbbell\b|\bgoblet\b|\bbulgarian split squat\b|\bhammer\b|\bconcentration\b|\bpreacher\b|\bspider\b|\bincline.*curl\b|\bscott\b|\barnold\b|\blateral raise\b|\bfront raise\b|\brear delt\b|\bzottman\b|\bkickback\b|\bfarmer\b|\bsuitcase\b|\bturkish\b/.test(
      text,
    )
  ) {
    // Distinguish barbell vs dumbbell when barbell/ez bar is explicitly named
    if (/\bbarbell\b|\bez bar\b/.test(text)) {
      return "barbell";
    }
    if (/\bcable\b/.test(text)) {
      return "cable";
    }
    return "dumbbell";
  }
  if (
    /\bbarbell\b|\bez bar\b|\bdeadlift\b|\bback squat\b|\bfront squat\b|\bsquat\b|\bbench press\b|\boverhead press\b|\bpendlay\b|\brack pull\b|\bgood morning\b|\bhip thrust\b|\bglute bridge\b|\bpower clean\b|\bclean and press\b|\bjm press\b|\blandmine\b/.test(
      text,
    ) &&
    !/\bsissy squat\b/.test(text)
  ) {
    return "barbell";
  }
  if (/\bpush up\b|\bpull up\b|\bchin up\b|\bdip\b|\bplank\b|\bcrunch\b|\bhanging\b|\blying leg raise\b|\bdead bug\b|\bbird dog\b|\bhollow\b|\bmountain climber\b|\bburpee\b|\bwall sit\b|\bsissy squat\b|\bnordic\b|\binverted row\b|\bbar hang\b|\bbox jump\b|\bjump rope\b/.test(text)) {
    return "bodyweight";
  }
  return "other";
}

function inferFromMuscleGroupFallback(muscleGroupNorm: string): {
  movementPattern: string;
  exerciseTier: ExerciseTier;
} {
  if (muscleGroupNorm.includes("dui truoc")) return { movementPattern: "knee_dominant_compound", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("dui sau")) return { movementPattern: "hamstring_isolation", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("dui trong")) return { movementPattern: "adductor_abductor", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("mong")) return { movementPattern: "glute_isolation", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("bap chan")) return { movementPattern: "calf_isolation", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("nguc")) return { movementPattern: "horizontal_press_flat", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("xo")) return { movementPattern: "vertical_pull", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("lung duoi")) return { movementPattern: "lower_back_extension", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("lung")) return { movementPattern: "horizontal_pull_row", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("cau vai")) return { movementPattern: "trap_shrug", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("vai")) return { movementPattern: "lateral_delt_isolation", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("tay truoc")) return { movementPattern: "biceps_curl_standard", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("tay sau")) return { movementPattern: "triceps_pushdown", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("cang tay")) return { movementPattern: "forearm_grip", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("lien suon")) return { movementPattern: "core_rotation", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("bung")) return { movementPattern: "core_flexion", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("cardio")) return { movementPattern: "cardio_conditioning", exerciseTier: "isolation" };
  if (muscleGroupNorm.includes("full body")) return { movementPattern: "full_body_carry_power", exerciseTier: "secondary_compound" };
  if (muscleGroupNorm.includes("chan")) return { movementPattern: "knee_dominant_compound", exerciseTier: "secondary_compound" };
  return { movementPattern: "full_body_carry_power", exerciseTier: "isolation" };
}

export function inferExerciseClassification(input: {
  slug?: string | null;
  name: string;
  muscleGroup?: string | null;
}): {
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: EquipmentType;
} {
  const text = normalizeText(`${input.slug ?? ""} ${input.name}`);
  const muscleGroupNorm = normalizeText(input.muscleGroup);
  const equipment = inferEquipment(text);

  // Calves & Tibialis (check before leg press / seated / standing general rules)
  if (/\bcalf\b|\btibialis\b/.test(text)) {
    return { movementPattern: "calf_isolation", exerciseTier: "isolation", equipment };
  }

  // Lower body: Adductor / Abductor
  if (/\babduction\b|\badduction\b|\badductor\b|\babductor\b/.test(text)) {
    return { movementPattern: "adductor_abductor", exerciseTier: "isolation", equipment };
  }

  // Lower body: Hamstring isolation (before general curl)
  if (/\bleg curl\b|\bhamstring curl\b|\bglute ham raise\b|\bnordic\b/.test(text)) {
    return { movementPattern: "hamstring_isolation", exerciseTier: "isolation", equipment };
  }

  // Lower body: Quad isolation
  if (/\bleg extension\b|\bsissy squat\b|\bwall sit\b/.test(text)) {
    return { movementPattern: "quad_isolation", exerciseTier: "isolation", equipment };
  }

  // Lower body: Unilateral leg
  if (/\blunge\b|\bsplit squat\b|\bstep up\b/.test(text)) {
    return { movementPattern: "unilateral_leg", exerciseTier: "secondary_compound", equipment };
  }

  // Lower body: Glute isolation / thrust
  if (/\bhip thrust\b|\bglute bridge\b|\bpull through\b|\bcable kickback\b/.test(text) || (/\bkickback\b/.test(text) && muscleGroupNorm.includes("mong"))) {
    return {
      movementPattern: "glute_isolation",
      exerciseTier: /\bhip thrust\b|\bglute bridge\b/.test(text) ? "secondary_compound" : "isolation",
      equipment,
    };
  }

  // Lower body: Knee dominant compound
  if (/\bsquat\b|\bleg press\b/.test(text)) {
    const isPrimary =
      /\bbarbell squat\b|\bsquat squat\b|\bfront squat\b|\bhack squat\b|\bleg press\b/.test(text) ||
      normalizeText(input.slug) === "squat" ||
      normalizeText(input.name) === "squat";
    return {
      movementPattern: "knee_dominant_compound",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Lower / Back: Hip Hinge compound
  if (/\bromanian deadlift\b|\bstiff leg deadlift\b|\bsumo deadlift\b|\bdeadlift\b|\bgood morning\b|\brack pull\b/.test(text)) {
    const isPrimary = /\bdeadlift\b|\bromanian deadlift\b|\bsumo deadlift\b/.test(text);
    return {
      movementPattern: "hip_hinge_compound",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Lower back extension
  if (/\bback extension\b|\bhyperextension\b/.test(text)) {
    return { movementPattern: "lower_back_extension", exerciseTier: "isolation", equipment };
  }

  // Shoulders: Rear Delt (check before pec deck / fly!)
  if (/\brear delt\b|\breverse pec deck\b|\bface pull\b/.test(text)) {
    return { movementPattern: "rear_delt_isolation", exerciseTier: "isolation", equipment };
  }

  // Chest: Fly / Crossover
  if (/\bfly\b|\bflye\b|\bpec deck\b|\bcrossover\b/.test(text)) {
    return { movementPattern: "chest_isolation_fly", exerciseTier: "isolation", equipment };
  }

  // Chest: Decline / Chest Dip
  if (/\bdecline\b.*\b(press|push up)\b|\bchest dip\b/.test(text)) {
    return { movementPattern: "horizontal_press_decline", exerciseTier: "secondary_compound", equipment };
  }

  // Chest: Incline
  if (/\bincline\b.*\b(press|push up)\b/.test(text)) {
    return {
      movementPattern: "horizontal_press_incline",
      exerciseTier: /\bbarbell\b|\bdumbbell\b/.test(text) ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Chest: Flat Press / Push-up / Squeeze / Plate / Landmine chest press
  if (/\bbench press\b|\bchest press\b|\bsqueeze press\b|\bplate press\b|\blandmine chest\b|\bpush up\b/.test(text) && !/\bclose grip\b|\bdiamond\b/.test(text)) {
    const isPrimary = /\bbench press\b/.test(text) && !/\bsmith\b|\bpush up\b/.test(text);
    return {
      movementPattern: "horizontal_press_flat",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Back: Lat Isolation (check before vertical pull so straight arm lat pulldown stays isolation)
  if (/\bstraight arm\b.*\bpulldown\b|\bpullover\b/.test(text)) {
    return { movementPattern: "lat_isolation", exerciseTier: "isolation", equipment };
  }

  // Back: Vertical Pull
  if (/\bpull up\b|\bchin up\b|\blat pulldown\b/.test(text)) {
    const isPrimary = /\bpull up\b|\bchin up\b|\blat pulldown\b/.test(text) && !/\bassisted\b/.test(text);
    return {
      movementPattern: "vertical_pull",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Back: Horizontal Pull Row (exclude upright row which is shoulder)
  if (/\brow\b/.test(text) && !/\bupright row\b|\browing machine\b/.test(text)) {
    const isPrimary = /\bbarbell bent over row\b|\bpendlay\b|\bt bar\b|\bseated cable row\b|\bone arm dumbbell row\b/.test(text);
    return {
      movementPattern: "horizontal_pull_row",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Shoulders: Traps
  if (/\bshrug\b/.test(text)) {
    return { movementPattern: "trap_shrug", exerciseTier: "isolation", equipment };
  }

  // Shoulders: Lateral Raise / Upright Row / Cable Y Raise
  if (/\blateral raise\b|\by raise\b|\bupright row\b/.test(text)) {
    return { movementPattern: "lateral_delt_isolation", exerciseTier: "isolation", equipment };
  }

  // Shoulders: Front Raise
  if (/\bfront raise\b/.test(text)) {
    return { movementPattern: "front_delt_isolation", exerciseTier: "isolation", equipment };
  }

  // Shoulders: Vertical Press
  if (/\bshoulder press\b|\boverhead press\b|\barnold press\b|\blandmine press\b/.test(text)) {
    const isPrimary = /\boverhead press\b|\bshoulder press\b/.test(text) && !/\bmachine\b/.test(text);
    return {
      movementPattern: "vertical_press",
      exerciseTier: isPrimary ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  // Triceps: Compound
  if (/\bclose grip bench press\b|\btriceps dip\b|\bbench dip\b|\bjm press\b|\bdiamond push up\b/.test(text)) {
    return { movementPattern: "triceps_compound", exerciseTier: "secondary_compound", equipment };
  }

  // Triceps: Pushdown / Kickback
  if (/\bpushdown\b|\bdumbbell kickback\b/.test(text)) {
    return { movementPattern: "triceps_pushdown", exerciseTier: "isolation", equipment };
  }

  // Triceps: Overhead / Lying extension
  if (/\btriceps extension\b|\bskull crusher\b/.test(text)) {
    return { movementPattern: "triceps_overhead", exerciseTier: "isolation", equipment };
  }

  // Forearms & Grip (check before generic curl)
  if (/\bwrist curl\b|\bwrist roller\b|\bbar hang\b|\bplate pinch\b|\bgripper\b/.test(text)) {
    return { movementPattern: "forearm_grip", exerciseTier: "isolation", equipment };
  }

  // Biceps: Brachialis / Hammer / Reverse / Zottman
  if (/\bhammer curl\b|\breverse curl\b|\bzottman curl\b/.test(text)) {
    return { movementPattern: "biceps_brachialis", exerciseTier: "isolation", equipment };
  }

  // Biceps: Strict / Stretch (Preacher / Spider / Incline / Concentration / Bayesian)
  if (/\bpreacher curl\b|\bspider curl\b|\bincline dumbbell curl\b|\bconcentration curl\b|\bbayesian\b/.test(text)) {
    return { movementPattern: "biceps_curl_strict", exerciseTier: "isolation", equipment };
  }

  // Biceps: Standard Curl
  if (/\bcurl\b/.test(text)) {
    return { movementPattern: "biceps_curl_standard", exerciseTier: "isolation", equipment };
  }

  // Core: Rotation / Anti-rotation
  if (/\brussian twist\b|\bbicycle crunch\b|\bwoodchop\b|\bpallof\b|\bside plank\b/.test(text)) {
    return { movementPattern: "core_rotation", exerciseTier: "isolation", equipment };
  }

  // Core: Anti-extension / Stability
  if (/\bplank\b|\bab wheel\b|\bdead bug\b|\bbird dog\b|\bhollow hold\b/.test(text)) {
    return { movementPattern: "core_anti_extension", exerciseTier: "isolation", equipment };
  }

  // Core: Flexion
  if (/\bcrunch\b|\bleg raise\b/.test(text)) {
    return { movementPattern: "core_flexion", exerciseTier: "isolation", equipment };
  }

  // Conditioning / Cardio
  if (/\btreadmill\b|\bair bike\b|\bstair climber\b|\browing machine\b|\bjump rope\b|\bmachine\b.*\bcardio\b|\bmountain climber\b|\bburpee\b|\brope waves\b/.test(text)) {
    return { movementPattern: "cardio_conditioning", exerciseTier: "isolation", equipment };
  }

  // Full body / Carries / Olympic / Kettlebell
  if (/\bfarmer\b|\bsuitcase\b|\bsled\b|\bthruster\b|\bclean\b|\bswing\b|\bturkish\b|\bbox jump\b|\bmedicine ball\b|\boverhead pull\b/.test(text)) {
    return {
      movementPattern: "full_body_carry_power",
      exerciseTier: /\bclean\b|\bthruster\b/.test(text) ? "primary_compound" : "secondary_compound",
      equipment,
    };
  }

  const fallback = inferFromMuscleGroupFallback(muscleGroupNorm);
  return {
    movementPattern: fallback.movementPattern,
    exerciseTier: fallback.exerciseTier,
    equipment,
  };
}

export function resolveExerciseClassification<
  T extends {
    slug?: string | null;
    name: string;
    muscleGroup?: string | null;
    movementPattern?: string | null;
    exerciseTier?: string | null;
    equipment?: string | null;
  },
>(item: T): {
  movementPattern: string;
  exerciseTier: ExerciseTier;
  equipment: EquipmentType;
} {
  const inferred = inferExerciseClassification(item);
  return {
    movementPattern: isValidMovementPattern(item.movementPattern) ? item.movementPattern : inferred.movementPattern,
    exerciseTier: isValidExerciseTier(item.exerciseTier) ? item.exerciseTier : inferred.exerciseTier,
    equipment: isValidEquipment(item.equipment) ? item.equipment : inferred.equipment,
  };
}
