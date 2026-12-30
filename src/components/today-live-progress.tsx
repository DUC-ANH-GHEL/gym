"use client";

import { useEffect, useSyncExternalStore } from "react";
import { todayOptimisticStore } from "@/lib/today-optimistic-store";

export type ProgressExerciseItem = {
  id: string;
  name: string;
  completedSets: number;
  setCount: number;
  isCompleted: boolean;
};

function useOptimisticSnapshot(resetKey: string) {
  const snapshot = useSyncExternalStore(
    todayOptimisticStore.subscribe,
    todayOptimisticStore.getSnapshot,
    todayOptimisticStore.getServerSnapshot,
  );

  // Fresh server numbers replace the optimistic guess.
  useEffect(() => {
    todayOptimisticStore.reset();
  }, [resetKey]);

  return snapshot;
}

export function LiveWorkoutStats({
  completedExercises,
  totalExercises,
  completedSets,
  totalSets,
}: {
  completedExercises: number;
  totalExercises: number;
  completedSets: number;
  totalSets: number;
}) {
  const snapshot = useOptimisticSnapshot(`${completedExercises}-${completedSets}`);
  const liveExercises = Math.min(totalExercises, Math.max(0, completedExercises + snapshot.exercisesDelta));
  const liveSets = Math.min(totalSets, Math.max(0, completedSets + snapshot.setsDelta));

  return (
    <div className="flex shrink-0 items-center divide-x divide-[#23262B] rounded-[14px] border border-[#1F2329] bg-[#14161A] px-1 py-1.5">
      <div className="px-2.5 text-center">
        <p className="text-[16px] font-black leading-none tabular-nums text-[#C8F31D]">
          {liveExercises}
          <span className="text-[12px] font-bold text-[#8B919B]">/{totalExercises}</span>
        </p>
        <p className="mt-1 text-[10px] font-bold leading-none text-[#8B919B]">bài</p>
      </div>
      <div className="px-2.5 text-center">
        <p className="text-[16px] font-black leading-none tabular-nums text-[#F4F5F7]">
          {liveSets}
          <span className="text-[12px] font-bold text-[#8B919B]">/{totalSets}</span>
        </p>
        <p className="mt-1 text-[10px] font-bold leading-none text-[#8B919B]">set</p>
      </div>
    </div>
  );
}

export function LiveExerciseProgressBar({
  exercises,
  activeExerciseId,
  completedSets,
  totalSets,
}: {
  exercises: ProgressExerciseItem[];
  activeExerciseId: string | null;
  completedSets: number;
  totalSets: number;
}) {
  const snapshot = useOptimisticSnapshot(`${completedSets}-${activeExerciseId ?? ""}`);
  const currentActiveId = snapshot.activeExerciseId ?? activeExerciseId;
  const liveTotalSets = Math.min(totalSets, Math.max(0, completedSets + snapshot.setsDelta));
  const doneExercises = exercises.filter((item) => {
    const liveDone = Math.min(item.setCount, item.completedSets + (snapshot.exerciseSetDeltas[item.id] ?? 0));
    return item.setCount > 0 ? liveDone >= item.setCount : item.isCompleted;
  }).length;

  if (exercises.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex items-center ${exercises.length > 10 ? "gap-1" : "gap-1.5"}`}
      role="progressbar"
      aria-label={`Tiến độ buổi tập: ${doneExercises}/${exercises.length} bài, ${liveTotalSets}/${totalSets} set`}
      aria-valuemin={0}
      aria-valuemax={totalSets}
      aria-valuenow={liveTotalSets}
    >
      {exercises.map((item) => {
        const liveDone = Math.min(item.setCount, item.completedSets + (snapshot.exerciseSetDeltas[item.id] ?? 0));
        const percent = item.setCount > 0 ? Math.round((liveDone / item.setCount) * 100) : item.isCompleted ? 100 : 0;
        const isDone = percent >= 100;
        const isCurrent = item.id === currentActiveId;

        return (
          <div
            key={item.id}
            title={`${item.name}: ${liveDone}/${item.setCount} set`}
            className={`relative h-[7px] flex-1 overflow-hidden rounded-full transition-colors ${
              isCurrent && !isDone ? "bg-[#252A32] ring-1 ring-[#C8F31D]/80" : "bg-[#23262B]"
            }`}
          >
            {percent > 0 ? (
              <div
                className="h-full rounded-full bg-[#C8F31D] transition-[width] duration-300 ease-out"
                style={{ width: `${percent}%` }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
