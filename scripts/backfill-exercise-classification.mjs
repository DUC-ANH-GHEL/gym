import { PrismaClient } from "@prisma/client";
import { inferExerciseClassification } from "../src/lib/exercise-classification.ts";

const prisma = new PrismaClient();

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

  console.log(`Checked ${items.length} exercises, backfilled ${updatedCount} items.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
