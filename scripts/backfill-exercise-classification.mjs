import { PrismaClient } from "@prisma/client";
import { inferExerciseClassification } from "../src/lib/exercise-classification.ts";

const prisma = new PrismaClient();
const force = process.argv.includes("--force");

async function main() {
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
    if (!force && item.movementPattern && item.exerciseTier && item.equipment) {
      continue;
    }

    const inferred = inferExerciseClassification(item);
    const nextPattern = force ? inferred.movementPattern : (item.movementPattern || inferred.movementPattern);
    const nextTier = force ? inferred.exerciseTier : (item.exerciseTier || inferred.exerciseTier);
    const nextEquip = force ? inferred.equipment : (item.equipment || inferred.equipment);

    if (
      item.movementPattern === nextPattern &&
      item.exerciseTier === nextTier &&
      item.equipment === nextEquip
    ) {
      continue;
    }

    await prisma.exerciseCatalogItem.update({
      where: { id: item.id },
      data: {
        movementPattern: nextPattern,
        exerciseTier: nextTier,
        equipment: nextEquip,
      },
    });
    updatedCount += 1;
  }

  console.log(`Checked ${items.length} exercises (force=${force}), updated ${updatedCount} items.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
