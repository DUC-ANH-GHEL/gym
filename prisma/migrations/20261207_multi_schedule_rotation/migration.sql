-- AlterTable
ALTER TABLE "ExerciseCatalogItem"
ADD COLUMN "movementPattern" TEXT,
ADD COLUMN "exerciseTier" TEXT,
ADD COLUMN "equipment" TEXT;

-- CreateTable
CREATE TABLE "UserWorkoutPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sourceTemplateId" TEXT,
    "isActiveInRotation" BOOLEAN NOT NULL DEFAULT true,
    "rotationOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserWorkoutPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserWorkoutPlanDay" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "isRestDay" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserWorkoutPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserWorkoutPlanExercise" (
    "id" TEXT NOT NULL,
    "planDayId" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserWorkoutPlanExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserWorkoutPlanSet" (
    "id" TEXT NOT NULL,
    "planExerciseId" TEXT NOT NULL,
    "setIndex" INTEGER NOT NULL,
    "intensityPercent" INTEGER,
    "targetReps" INTEGER,
    "targetWeightKg" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserWorkoutPlanSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRotationConfig" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'STATIC',
    "planOrderMode" TEXT NOT NULL DEFAULT 'SEQUENTIAL',
    "weeksPerPlan" INTEGER NOT NULL DEFAULT 1,
    "exerciseSource" TEXT NOT NULL DEFAULT 'PLANS_THEN_CATALOG',
    "variationIntensity" TEXT NOT NULL DEFAULT 'BALANCED',
    "avoidSameWeekDuplicates" BOOLEAN NOT NULL DEFAULT true,
    "avoidLastWeekSameDay" BOOLEAN NOT NULL DEFAULT true,
    "allowDayShuffle" BOOLEAN NOT NULL DEFAULT false,
    "autoRotateWeekly" BOOLEAN NOT NULL DEFAULT true,
    "currentWeekKey" TEXT,
    "currentPlanId" TEXT,
    "weeksOnCurrentPlan" INTEGER NOT NULL DEFAULT 0,
    "rotationCursor" INTEGER NOT NULL DEFAULT 0,
    "shuffleSeed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserRotationConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyScheduleGeneration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "sourcePlanId" TEXT,
    "sourcePlanName" TEXT,
    "shuffleSeed" INTEGER NOT NULL DEFAULT 0,
    "daysJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyScheduleGeneration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExerciseCatalogItem_movementPattern_exerciseTier_idx" ON "ExerciseCatalogItem"("movementPattern", "exerciseTier");

-- CreateIndex
CREATE INDEX "UserWorkoutPlan_userId_rotationOrder_idx" ON "UserWorkoutPlan"("userId", "rotationOrder");

-- CreateIndex
CREATE INDEX "UserWorkoutPlan_sourceTemplateId_idx" ON "UserWorkoutPlan"("sourceTemplateId");

-- CreateIndex
CREATE INDEX "UserWorkoutPlanDay_planId_dayOfWeek_idx" ON "UserWorkoutPlanDay"("planId", "dayOfWeek");

-- CreateIndex
CREATE UNIQUE INDEX "UserWorkoutPlanDay_planId_dayOfWeek_key" ON "UserWorkoutPlanDay"("planId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "UserWorkoutPlanExercise_planDayId_orderIndex_idx" ON "UserWorkoutPlanExercise"("planDayId", "orderIndex");

-- CreateIndex
CREATE INDEX "UserWorkoutPlanExercise_catalogItemId_idx" ON "UserWorkoutPlanExercise"("catalogItemId");

-- CreateIndex
CREATE INDEX "UserWorkoutPlanSet_planExerciseId_setIndex_idx" ON "UserWorkoutPlanSet"("planExerciseId", "setIndex");

-- CreateIndex
CREATE UNIQUE INDEX "UserRotationConfig_userId_key" ON "UserRotationConfig"("userId");

-- CreateIndex
CREATE INDEX "WeeklyScheduleGeneration_userId_createdAt_idx" ON "WeeklyScheduleGeneration"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyScheduleGeneration_userId_weekKey_key" ON "WeeklyScheduleGeneration"("userId", "weekKey");

-- AddForeignKey
ALTER TABLE "UserWorkoutPlan" ADD CONSTRAINT "UserWorkoutPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWorkoutPlan" ADD CONSTRAINT "UserWorkoutPlan_sourceTemplateId_fkey" FOREIGN KEY ("sourceTemplateId") REFERENCES "WorkoutTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWorkoutPlanDay" ADD CONSTRAINT "UserWorkoutPlanDay_planId_fkey" FOREIGN KEY ("planId") REFERENCES "UserWorkoutPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWorkoutPlanExercise" ADD CONSTRAINT "UserWorkoutPlanExercise_planDayId_fkey" FOREIGN KEY ("planDayId") REFERENCES "UserWorkoutPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWorkoutPlanExercise" ADD CONSTRAINT "UserWorkoutPlanExercise_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "ExerciseCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWorkoutPlanSet" ADD CONSTRAINT "UserWorkoutPlanSet_planExerciseId_fkey" FOREIGN KEY ("planExerciseId") REFERENCES "UserWorkoutPlanExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRotationConfig" ADD CONSTRAINT "UserRotationConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyScheduleGeneration" ADD CONSTRAINT "WeeklyScheduleGeneration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
