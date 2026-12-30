"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExerciseMediaPreview } from "@/components/exercise-media-preview";
import { InstantRestBar } from "@/components/instant-rest-bar";
import { TodayBusyButton } from "@/components/today-busy-button";
import { TodayCompleteExercise } from "@/components/today-complete-exercise";
import { TodaySetControls } from "@/components/today-set-controls";
import { getExerciseMedia } from "@/lib/exercise-media";
import { todayOptimisticStore } from "@/lib/today-optimistic-store";
import { EXERCISE_REST_SECONDS, SET_REST_SECONDS } from "@/lib/workout-rest";
import { getNextSetToFill, getSetDisplayNumber, getSetEntryDefaults } from "@/lib/workout-today-flow";

const TEXT = {
  active: "Đang tập",
  noMuscleGroup: "Chưa có nhóm cơ",
  noImage: "Chưa có ảnh",
};

export type LiveSetLog = {
  id: string;
  setIndex: number;
  targetReps: number | null;
  targetWeightKg: number | null;
  actualReps: number | null;
  actualWeightKg: number | null;
  isCompleted: boolean;
};

export type LiveExercise = {
  id: string;
  orderNumber?: number;
  name: string;
  muscleGroup: string | null;
  imageUrl: string | null;
  animationUrl: string | null;
  note: string | null;
  setLogs: LiveSetLog[];
  previousFinalSet: { actualWeightKg: number | null; actualReps: number | null } | null;
};

type Snapshot = { activeIndex: number; setsByExercise: LiveSetLog[][]; currentSetId: string | null };

function completeSets(sets: LiveSetLog[], weightKg: number | null) {
  return sets.map((setLog) => ({
    ...setLog,
    isCompleted: true,
    actualWeightKg: weightKg ?? setLog.actualWeightKg,
  }));
}

// The whole in-progress exercise card lives in local state, so "Xong set" / "Xong cả bài" move on to the next
// set or the next exercise at once while the server saves in the background. The page re-keys this component
// when the server answers, which swaps the guess for the real data.
export function TodayLiveExercise({
  busyAction,
  busyIds,
  busyReason,
  canDeferBusy = false,
  completeAction,
  exercises,
  initialSelectedSetId,
  restEnabled,
  saveAction,
  serverRestDueAtMs,
  totalExercises,
  workoutDayExerciseId,
}: {
  busyAction?: (formData: FormData) => Promise<void>;
  busyIds?: string;
  busyReason?: string | null;
  canDeferBusy?: boolean;
  completeAction: (formData: FormData) => Promise<void>;
  exercises: LiveExercise[];
  initialSelectedSetId: string;
  restEnabled: boolean;
  saveAction: (formData: FormData) => Promise<void>;
  serverRestDueAtMs: number | null;
  totalExercises: number;
  workoutDayExerciseId?: string;
}) {
  const router = useRouter();
  const setFormId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const [setsByExercise, setSetsByExercise] = useState(() => exercises.map((exercise) => exercise.setLogs));
  const [currentSetId, setCurrentSetId] = useState<string | null>(initialSelectedSetId);
  const [localRest, setLocalRest] = useState<{ dueAtMs: number; totalSeconds: number } | null>(null);
  const [liveWeightKg, setLiveWeightKg] = useState<number | null>(null);
  const snapshotRef = useRef<Snapshot | null>(null);

  const exercise = exercises[activeIndex];
  const sets = setsByExercise[activeIndex];
  const nextExercise = exercises[activeIndex + 1] ?? null;
  const current = sets.find((setLog) => setLog.id === currentSetId) ?? getNextSetToFill(sets);
  const completedCount = sets.filter((setLog) => setLog.isCompleted).length;
  const isLastSet = completedCount + 1 >= sets.length;
  const defaults = current ? getSetEntryDefaults(current, sets, exercise.previousFinalSet) : { weightKg: null, reps: null };
  const restDueAtMs = Math.max(serverRestDueAtMs ?? 0, localRest?.dueAtMs ?? 0) || null;
  const media = getExerciseMedia(exercise, "workout");
  const completeWeightKg = liveWeightKg ?? defaults.weightKg;

  if (!current) {
    return null;
  }

  const currentSetNumber = getSetDisplayNumber(sets, current);

  function startRest(totalSeconds: number) {
    if (restEnabled) {
      setLocalRest({ dueAtMs: Date.now() + totalSeconds * 1000, totalSeconds });
    }
  }

  function moveToNextExercise(nextSets: LiveSetLog[][]) {
    if (!nextExercise) {
      return;
    }

    setLiveWeightKg(null);
    setSetsByExercise(nextSets);
    setActiveIndex(activeIndex + 1);
    setCurrentSetId(getNextSetToFill(nextSets[activeIndex + 1])?.id ?? null);
  }

  function remember() {
    snapshotRef.current = { activeIndex, setsByExercise, currentSetId };
  }

  function handleSetSubmit({ weightKg, reps }: { weightKg: number; reps: number }) {
    if (!current) {
      return;
    }

    remember();
    todayOptimisticStore.add(1, {
      exerciseId: exercise.id,
      completedExercise: isLastSet,
      nextExerciseId: isLastSet ? (nextExercise?.id ?? null) : undefined,
    });
    startRest(isLastSet ? EXERCISE_REST_SECONDS : SET_REST_SECONDS);

    const nextSets = setsByExercise.map((exerciseSets, index) =>
      index === activeIndex
        ? exerciseSets.map((setLog) =>
            setLog.id === current.id ? { ...setLog, isCompleted: true, actualWeightKg: weightKg, actualReps: reps } : setLog,
          )
        : exerciseSets,
    );

    if (!isLastSet) {
      setSetsByExercise(nextSets);
      setCurrentSetId(getNextSetToFill(nextSets[activeIndex])?.id ?? null);
      return;
    }

    moveToNextExercise(nextSets);
  }

  function handleCompleteSubmit({ weightKg }: { weightKg: number }) {
    remember();
    todayOptimisticStore.add(sets.length - completedCount, {
      exerciseId: exercise.id,
      completedExercise: true,
      nextExerciseId: nextExercise?.id ?? null,
    });
    startRest(EXERCISE_REST_SECONDS);
    moveToNextExercise(
      setsByExercise.map((exerciseSets, index) => (index === activeIndex ? completeSets(exerciseSets, weightKg) : exerciseSets)),
    );
  }

  function handleFailed() {
    const snapshot = snapshotRef.current;
    snapshotRef.current = null;
    setLocalRest(null);

    if (snapshot) {
      todayOptimisticStore.reset();
      setActiveIndex(snapshot.activeIndex);
      setSetsByExercise(snapshot.setsByExercise);
      setCurrentSetId(snapshot.currentSetId);
    }

    router.refresh();
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#1F2329] bg-[#131519]">
      <div className="shrink-0 p-2 pb-0">
        <div className="relative h-[clamp(160px,26svh,210px)] overflow-hidden rounded-[16px] border border-[#232832] bg-black [@media(min-height:760px)]:h-[clamp(200px,31svh,265px)] [@media(min-height:860px)]:h-[clamp(240px,34svh,320px)]">
          <ExerciseMediaPreview
            key={exercise.id}
            media={media}
            alt={exercise.name}
            width={720}
            height={420}
            imageClassName="h-full w-full object-cover"
            placeholderClassName="flex h-full w-full items-center justify-center rounded-[16px] bg-[#0A0B0D] text-[15px] font-bold text-[#8B919B]"
            placeholderLabel={TEXT.noImage}
            buttonClassName="block h-full w-full rounded-[16px] bg-black"
            sizes="(max-width: 480px) 100vw, 480px"
            priority
          />
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-2.5 py-1 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C8F31D]" />
            <span className="text-[11px] font-extrabold text-[#F9FAFB]">
              {exercise.orderNumber && totalExercises > 0 ? `Bài ${exercise.orderNumber}/${totalExercises} · ` : ""}
              {TEXT.active}
            </span>
          </div>
          {canDeferBusy && busyAction && activeIndex === 0 ? (
            <div className="absolute right-2.5 top-2.5">
              <TodayBusyButton
                action={busyAction}
                exerciseLogId={exercise.id}
                workoutDayExerciseId={workoutDayExerciseId}
                busyIds={busyIds}
                className="inline-flex min-h-[30px] shrink-0 items-center justify-center rounded-full border border-[#F59E0B]/45 bg-[#2A1F08]/85 px-2.5 text-[11px] font-black text-[#FDE68A] backdrop-blur-md active:scale-[0.97]"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 pb-[92px] pt-2.5">
        <div className="min-w-0">
          <h2 className="break-words text-[20px] font-black leading-[1.1] text-[#F9FAFB]">{exercise.name}</h2>
          <p className="mt-0.5 break-words text-[13px] font-semibold leading-4 text-[#9CA3AF]">
            {exercise.muscleGroup || TEXT.noMuscleGroup}
          </p>
        </div>

        {busyReason && activeIndex === 0 ? (
          <p className="rounded-[12px] border border-[#F59E0B]/35 bg-[#2A1F08]/80 px-2.5 py-1.5 text-[11px] font-bold leading-4 text-[#FDE68A]">
            {busyReason}
          </p>
        ) : null}

        <TodaySetControls
          key={current.id}
          formId={setFormId}
          hideSubmitButton
          setCount={sets.length}
          setLogId={current.id}
          setNumber={currentSetNumber}
          defaultWeightKg={defaults.weightKg}
          defaultReps={defaults.reps}
          restDueAtMs={restDueAtMs}
          isLastSet={isLastSet}
          action={saveAction}
          onOptimisticSubmit={handleSetSubmit}
          onWeightChange={setLiveWeightKg}
          onFailed={handleFailed}
        />
      </div>

      {/* Single full-width primary CTA in the thumb zone */}
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-30 w-[calc(100%-24px)] max-w-[456px] -translate-x-1/2">
        <TodayCompleteExercise
          key={`${exercise.id}-${current.id}`}
          action={completeAction}
          defaultWeightKg={completeWeightKg}
          exerciseLogId={exercise.id}
          restDueAtMs={restDueAtMs}
          triggerClassName="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[16px] bg-[#C8F31D] px-4 text-[18px] font-black text-[#0A0B0D] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#2A2F36] disabled:text-[#8B919B] disabled:active:scale-100"
          triggerLabel="Xong cả bài"
          onOptimisticSubmit={handleCompleteSubmit}
          onFailed={handleFailed}
        />
      </div>

      {localRest ? <InstantRestBar dueAtMs={localRest.dueAtMs} totalSeconds={localRest.totalSeconds} /> : null}
    </section>
  );
}
