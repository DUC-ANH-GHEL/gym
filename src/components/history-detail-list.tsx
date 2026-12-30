"use client";

import { useState } from "react";
import { PendingButton } from "@/components/ui";
import { clampWorkoutWeightKg, formatWorkoutWeightKg } from "@/lib/workout-set-entry";

export type HistoryDetailExercise = {
  id: string;
  name: string;
  muscleGroup: string | null;
  setCount: number;
  repsLabel: string;
  weightKg: number;
};

export function HistoryDetailList({
  workoutLogId,
  exercises,
  updateWeightAction,
}: {
  workoutLogId: string;
  exercises: HistoryDetailExercise[];
  updateWeightAction: (formData: FormData) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftWeight, setDraftWeight] = useState<number>(0);

  function startEdit(ex: HistoryDetailExercise) {
    if (editingId === ex.id) {
      setEditingId(null);
      return;
    }
    setEditingId(ex.id);
    setDraftWeight(ex.weightKg);
  }

  return (
    <div className="overflow-hidden rounded-[20px] border border-[#1F2329] bg-[#131519]">
      {exercises.map((ex, index) => {
        const isEditing = editingId === ex.id;

        return (
          <div key={ex.id} className="space-y-2.5 border-b border-white/5 px-3.5 py-3 last:border-b-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-black text-[#F9FAFB]">
                  {index + 1}. {ex.name}
                </p>
                <p className="mt-0.5 truncate text-[12px] font-semibold text-[#8B919B]">
                  {ex.muscleGroup || "Chưa có nhóm cơ"} · {ex.setCount} set
                  {ex.repsLabel ? ` × ${ex.repsLabel}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-full border border-[#C8F31D]/30 bg-[#C8F31D]/12 px-2.5 py-1 text-[12px] font-black tabular-nums text-[#C8F31D]">
                  {formatWorkoutWeightKg(ex.weightKg)} kg
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(ex)}
                  className="min-h-[30px] rounded-[10px] border border-[#252A33] bg-[#181C23] px-2.5 text-[11px] font-bold text-[#D1D5DB] active:scale-95"
                >
                  {isEditing ? "Hủy" : "Sửa"}
                </button>
              </div>
            </div>

            {isEditing ? (
              <form
                action={async (formData) => {
                  await updateWeightAction(formData);
                  setEditingId(null);
                }}
                className="flex items-center gap-2 rounded-[14px] border border-[#232730] bg-[#0D0F12] p-2"
              >
                <input type="hidden" name="workoutLogId" value={workoutLogId} />
                <input type="hidden" name="exerciseLogId" value={ex.id} />
                <input type="hidden" name="actualWeightKg" value={formatWorkoutWeightKg(draftWeight)} />
                <button
                  type="button"
                  onClick={() => setDraftWeight((w) => clampWorkoutWeightKg(w - 2.5))}
                  aria-label="Giảm tạ"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B1F26] text-[18px] font-black text-[#F9FAFB] active:scale-90"
                >
                  −
                </button>
                <div className="flex-1 text-center text-[18px] font-black tabular-nums text-[#F9FAFB]">
                  {formatWorkoutWeightKg(draftWeight)} kg
                </div>
                <button
                  type="button"
                  onClick={() => setDraftWeight((w) => clampWorkoutWeightKg(w + 2.5))}
                  aria-label="Tăng tạ"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B1F26] text-[18px] font-black text-[#F9FAFB] active:scale-90"
                >
                  +
                </button>
                <PendingButton
                  className="h-9 shrink-0 rounded-[10px] bg-[#C8F31D] px-3.5 text-[12px] font-black text-[#0A0B0D] active:scale-95"
                  pendingLabel="Lưu..."
                >
                  Lưu
                </PendingButton>
              </form>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
