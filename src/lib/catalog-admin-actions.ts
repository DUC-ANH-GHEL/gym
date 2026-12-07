"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";
import { exerciseCatalogItemSchema } from "@/lib/validators";
import { isAllowedExerciseAnimationUrl } from "@/lib/exercise-media";
import {
  inferExerciseClassification,
  isValidEquipment,
  isValidExerciseTier,
  isValidMovementPattern,
} from "@/lib/exercise-classification";

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function buildUniqueSlug(name: string) {
  const baseSlug = slugify(name) || `exercise-${Date.now()}`;
  let slug = baseSlug;
  let suffix = 2;

  while (await prisma.exerciseCatalogItem.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

function normalizeCatalogImageUrl(value: string | null | undefined) {
  const trimmed = value?.trim();

  if (!trimmed) {
    return "/exercise-placeholder.png";
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const isCloudinaryImage = parsed.protocol === "https:" && parsed.hostname === "res.cloudinary.com";
    return isCloudinaryImage ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function normalizeCatalogAnimationUrl(value: string | null | undefined) {
  const trimmed = value?.trim();

  if (!trimmed) {
    return null;
  }

  return isAllowedExerciseAnimationUrl(trimmed) ? trimmed : null;
}

export async function saveCatalogItemAction(formData: FormData): Promise<void> {
  await requireAdminUser();

  const parsed = exerciseCatalogItemSchema.safeParse({
    name: formData.get("name"),
    muscleGroup: formData.get("muscleGroup"),
    movementPattern: formData.get("movementPattern"),
    exerciseTier: formData.get("exerciseTier"),
    equipment: formData.get("equipment"),
    imageUrl: formData.get("imageUrl"),
    animationUrl: formData.get("animationUrl"),
    defaultWeightKg: formData.get("defaultWeightKg"),
    note: formData.get("note"),
    sortOrder: formData.get("sortOrder"),
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    redirect("/admin/exercises?error=invalid");
  }

  const imageUrl = normalizeCatalogImageUrl(parsed.data.imageUrl);
  if (!imageUrl) {
    redirect("/admin/exercises?error=image");
  }

  const animationUrl = normalizeCatalogAnimationUrl(parsed.data.animationUrl);
  if (parsed.data.animationUrl && !animationUrl) {
    redirect("/admin/exercises?error=animation");
  }

  const slug = await buildUniqueSlug(parsed.data.name);
  const inferred = inferExerciseClassification({
    slug,
    name: parsed.data.name,
    muscleGroup: parsed.data.muscleGroup || null,
  });
  const movementPattern = isValidMovementPattern(parsed.data.movementPattern)
    ? parsed.data.movementPattern
    : inferred.movementPattern;
  const exerciseTier = isValidExerciseTier(parsed.data.exerciseTier) ? parsed.data.exerciseTier : inferred.exerciseTier;
  const equipment = isValidEquipment(parsed.data.equipment) ? parsed.data.equipment : inferred.equipment;

  await prisma.exerciseCatalogItem.create({
    data: {
      slug,
      name: parsed.data.name,
      muscleGroup: parsed.data.muscleGroup || null,
      movementPattern,
      exerciseTier,
      equipment,
      imageUrl,
      animationUrl,
      defaultWeightKg: parsed.data.defaultWeightKg ?? null,
      note: parsed.data.note || null,
      sortOrder: parsed.data.sortOrder ?? 999,
      isActive: parsed.data.isActive ?? true,
    },
  });

  revalidatePath("/admin/exercises");
  revalidatePath("/admin/templates");
  revalidatePath("/exercises");
  revalidatePath("/schedule");
  revalidatePath("/today");
  redirect("/admin/exercises?created=1");
}

export async function updateCatalogItemAction(formData: FormData): Promise<void> {
  await requireAdminUser();
  const id = String(formData.get("id") || "");

  if (!id) {
    redirect("/admin/exercises?error=invalid");
  }

  const parsed = exerciseCatalogItemSchema.safeParse({
    name: formData.get("name"),
    muscleGroup: formData.get("muscleGroup"),
    movementPattern: formData.get("movementPattern"),
    exerciseTier: formData.get("exerciseTier"),
    equipment: formData.get("equipment"),
    imageUrl: formData.get("imageUrl"),
    animationUrl: formData.get("animationUrl"),
    defaultWeightKg: formData.get("defaultWeightKg"),
    note: formData.get("note"),
    sortOrder: formData.get("sortOrder"),
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    redirect("/admin/exercises?error=invalid");
  }

  const imageUrl = normalizeCatalogImageUrl(parsed.data.imageUrl);
  if (!imageUrl) {
    redirect("/admin/exercises?error=image");
  }

  const animationUrl = normalizeCatalogAnimationUrl(parsed.data.animationUrl);
  if (parsed.data.animationUrl && !animationUrl) {
    redirect("/admin/exercises?error=animation");
  }

  const movementPattern = isValidMovementPattern(parsed.data.movementPattern) ? parsed.data.movementPattern : null;
  const exerciseTier = isValidExerciseTier(parsed.data.exerciseTier) ? parsed.data.exerciseTier : null;
  const equipment = isValidEquipment(parsed.data.equipment) ? parsed.data.equipment : null;

  const updated = await prisma.exerciseCatalogItem.updateMany({
    where: { id },
    data: {
      name: parsed.data.name,
      muscleGroup: parsed.data.muscleGroup || null,
      movementPattern,
      exerciseTier,
      equipment,
      imageUrl,
      animationUrl,
      defaultWeightKg: parsed.data.defaultWeightKg ?? null,
      note: parsed.data.note || null,
      sortOrder: parsed.data.sortOrder ?? 999,
      isActive: parsed.data.isActive ?? true,
    },
  });

  if (updated.count !== 1) {
    redirect("/admin/exercises?error=invalid");
  }

  revalidatePath("/admin/exercises");
  revalidatePath("/admin/templates");
  revalidatePath("/exercises");
  revalidatePath("/schedule");
  revalidatePath("/today");
  redirect("/admin/exercises?updated=1");
}

export async function toggleCatalogItemActiveAction(formData: FormData): Promise<void> {
  await requireAdminUser();
  const id = String(formData.get("id") || "");
  const isActive = formData.get("isActive") === "on";

  if (!id) {
    redirect("/admin/exercises?error=invalid");
  }

  const updated = await prisma.exerciseCatalogItem.updateMany({
    where: { id },
    data: { isActive },
  });

  if (updated.count !== 1) {
    redirect("/admin/exercises?error=invalid");
  }

  revalidatePath("/admin/exercises");
  revalidatePath("/admin/templates");
  revalidatePath("/exercises");
  revalidatePath("/schedule");
  revalidatePath("/today");
}

export async function backfillExerciseClassificationAction(): Promise<void> {
  await requireAdminUser();

  const items = await prisma.exerciseCatalogItem.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      muscleGroup: true,
      movementPattern: true,
      exerciseTier: true,
      equipment: true,
    },
  });

  let updatedCount = 0;

  for (const item of items) {
    if (item.movementPattern && item.exerciseTier && item.equipment) {
      continue;
    }

    const inferred = inferExerciseClassification(item);
    await prisma.exerciseCatalogItem.update({
      where: { id: item.id },
      data: {
        movementPattern: item.movementPattern || inferred.movementPattern,
        exerciseTier: item.exerciseTier || inferred.exerciseTier,
        equipment: item.equipment || inferred.equipment,
      },
    });
    updatedCount += 1;
  }

  revalidatePath("/admin/exercises");
  revalidatePath("/schedule");
  revalidatePath("/schedule/plans");
  redirect(`/admin/exercises?backfilled=${updatedCount}`);
}
