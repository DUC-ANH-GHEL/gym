"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TodayExercisePicker, type TodayExercisePickerRow } from "@/components/today-exercise-picker";
import { todayOptimisticStore } from "@/lib/today-optimistic-store";
import type { WorkoutNavigationResult } from "@/lib/workout-actions";
import { getTodayExerciseHref } from "@/lib/workout-today-flow";

export type ProgressExerciseItem = {
  id: string;
  workoutDayExerciseId: string;
  exerciseLogId: string | null;
  name: string;
  completedSets: number;
  setCount: number;
  isStarted: boolean;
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

function useRestLocked(restDueAtMs: number | null) {
  const [now, setNow] = useState(() => Date.now());
  const locked = typeof restDueAtMs === "number" && restDueAtMs > now;

  useEffect(() => {
    if (!locked) {
      return;
    }

    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [locked]);

  return locked;
}

export function LiveWorkoutStatsTrigger({
  action,
  completedExercises,
  totalExercises,
  completedSets,
  totalSets,
  restDueAtMs,
  rows,
}: {
  action: (formData: FormData) => Promise<WorkoutNavigationResult>;
  completedExercises: number;
  totalExercises: number;
  completedSets: number;
  totalSets: number;
  restDueAtMs: number | null;
  rows: TodayExercisePickerRow[];
}) {
  const snapshot = useOptimisticSnapshot(`${completedExercises}-${completedSets}`);
  const liveExercises = Math.min(totalExercises, Math.max(0, completedExercises + snapshot.exercisesDelta));
  const liveSets = Math.min(totalSets, Math.max(0, completedSets + snapshot.setsDelta));
  const percent = totalSets > 0 ? Math.round((liveSets / totalSets) * 100) : 0;

  return (
    <TodayExercisePicker
      action={action}
      restDueAtMs={restDueAtMs}
      rows={rows}
      subtitle={`${liveExercises}/${totalExercises} bài · ${liveSets}/${totalSets} set (${percent}%)`}
      triggerClassName="flex shrink-0 items-center gap-2 rounded-[14px] border border-[#232730] bg-[#14171D] px-2.5 py-1.5 text-right transition hover:border-[#C8F31D]/50 active:scale-[0.97]"
      trigger={
        <>
          <div>
            <p className="text-[13px] font-black leading-tight tabular-nums text-[#F4F5F7]">
              <span className="text-[#C8F31D]">
                {liveExercises}/{totalExercises}
              </span>{" "}
              bài
            </p>
            <p className="mt-0.5 text-[10px] font-semibold leading-none tabular-nums text-[#8B919B]">
              {liveSets}/{totalSets} set · {percent}%
            </p>
          </div>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#9CA3AF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
          </svg>
        </>
      }
    />
  );
}

export function LiveExerciseRail({
  action,
  exercises,
  activeExerciseId,
  completedSets,
  restDueAtMs,
  totalSets,
}: {
  action: (formData: FormData) => Promise<WorkoutNavigationResult>;
  exercises: ProgressExerciseItem[];
  activeExerciseId: string | null;
  completedSets: number;
  restDueAtMs: number | null;
  totalSets: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const restLocked = useRestLocked(restDueAtMs);
  const snapshot = useOptimisticSnapshot(`${completedSets}-${activeExerciseId ?? ""}`);
  const currentActiveId = snapshot.activeExerciseId ?? activeExerciseId;
  const liveTotalSets = Math.min(totalSets, Math.max(0, completedSets + snapshot.setsDelta));

  if (exercises.length === 0) {
    return null;
  }

  function handleSelect(item: ProgressExerciseItem, isDone: boolean) {
    if (item.id === currentActiveId || isPending) {
      return;
    }

    const href = getTodayExerciseHref({
      exerciseLogId: item.exerciseLogId,
      isCompleted: isDone,
      isStarted: item.isStarted,
    });

    if (href && isDone) {
      router.push(href);
      return;
    }

    if (restLocked) {
      return;
    }

    if (href) {
      router.push(href);
      return;
    }

    setPendingId(item.id);
    const formData = new FormData();
    formData.set("workoutDayExerciseId", item.workoutDayExerciseId);
    startTransition(async () => {
      try {
        const result = await action(formData);
        router.replace(result.nextUrl);
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <div
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5"
      role="navigation"
      aria-label={`Danh sách ${exercises.length} bài tập hôm nay (${liveTotalSets}/${totalSets} set)`}
    >
      {exercises.map((item, index) => {
        const liveDone = Math.min(item.setCount, item.completedSets + (snapshot.exerciseSetDeltas[item.id] ?? 0));
        const isDone = item.setCount > 0 ? liveDone >= item.setCount : item.isCompleted;
        const isCurrent = item.id === currentActiveId;
        const isLocked = restLocked && !isDone && !isCurrent;
        const isLoading = isPending && pendingId === item.id;

        if (isCurrent) {
          return (
            <button
              key={item.id}
              type="button"
              aria-current="step"
              title={`${item.name}: ${liveDone}/${item.setCount} set`}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#C8F31D] px-3 text-[12px] font-black text-[#0A0B0D] shadow-[0_0_0_3px_rgba(200,243,29,0.16)]"
            >
              <span>Bài {index + 1}</span>
              <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                {liveDone}/{item.setCount}
              </span>
            </button>
          );
        }

        if (isDone) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item, true)}
              title={`Xem lại bài ${index + 1}: ${item.name}`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C8F31D]/50 bg-[#C8F31D]/15 text-[13px] font-black text-[#C8F31D] transition active:scale-95"
            >
              ✓
            </button>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            disabled={isLocked || isLoading}
            onClick={() => handleSelect(item, false)}
            title={isLocked ? "Hết giờ nghỉ rồi hãy chuyển bài" : `Chuyển sang bài ${index + 1}: ${item.name}`}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#252A33] bg-[#16191F] text-[12px] font-bold text-[#9CA3AF] transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
              isLoading ? "animate-pulse" : ""
            }`}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
