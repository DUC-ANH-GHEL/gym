"use client";

import { useState } from "react";
import { PendingButton } from "@/components/ui";
import type { SwapSuggestion } from "@/lib/schedule-rotation-engine";

const EQUIPMENT_SHORT_LABELS: Record<string, string> = {
  barbell: "Đòn tạ",
  dumbbell: "Tạ đơn",
  machine: "Máy",
  cable: "Cáp",
  smith: "Smith",
  bodyweight: "Tự trọng",
  kettlebell: "Kettlebell",
  other: "Khác",
};

export function EquivalentExerciseSwap({
  workoutDayExerciseId,
  exerciseName,
  patternLabel,
  tierLabel,
  suggestions,
  swapAction,
  compact = false,
}: {
  workoutDayExerciseId: string;
  exerciseName: string;
  patternLabel: string;
  tierLabel: string;
  suggestions: SwapSuggestion[];
  swapAction: (formData: FormData) => Promise<void>;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (suggestions.length === 0) {
    return null;
  }

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Đổi bài tương đương"
          aria-label={`Đổi bài tương đương cho ${exerciseName}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#252A33] bg-[#16191F] text-[13px] font-bold text-[#9CA3AF] transition hover:border-[#C8F31D]/50 hover:text-[#C8F31D] active:scale-95"
        >
          ⇄
        </button>

        {open ? (
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 px-2 pb-[calc(80px+env(safe-area-inset-bottom))] pt-[calc(18px+env(safe-area-inset-top))] backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setOpen(false)}
          >
            <div
              className="flex max-h-[72dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[24px] border border-[#1F2329] bg-[#0D0F12] shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#1F2329] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-black text-[#F9FAFB]">Đổi bài tương đương</h3>
                  <p className="mt-0.5 truncate text-[12px] font-semibold text-[#8B919B]">
                    Thay cho: {exerciseName} · {patternLabel} · {tierLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-full border border-[#2A2F36] bg-[#16191F] px-3.5 py-1.5 text-[12px] font-bold text-[#F4F5F7]"
                >
                  Đóng
                </button>
              </div>

              <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {suggestions.slice(0, 6).map((option) => (
                  <form
                    key={option.catalogItemId}
                    action={swapAction}
                    className="flex items-center justify-between gap-2 rounded-[14px] border border-[#1F2329] bg-[#14171D] px-3 py-2.5"
                  >
                    <input type="hidden" name="workoutDayExerciseId" value={workoutDayExerciseId} />
                    <input type="hidden" name="newCatalogItemId" value={option.catalogItemId} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-black text-[#F4F5F7]">{option.name}</p>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-[#8B919B]">
                        {EQUIPMENT_SHORT_LABELS[option.equipment] ?? option.equipment}
                        {option.reasons.length > 0 ? ` · ${option.reasons.slice(0, 2).join(" · ")}` : ""}
                      </p>
                    </div>
                    <PendingButton
                      className="shrink-0 rounded-[10px] bg-[#C8F31D] px-3 py-1.5 text-[12px] font-black text-[#0A0B0D] active:scale-95"
                      pendingLabel="Đang đổi..."
                    >
                      Chọn
                    </PendingButton>
                  </form>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[28px] items-center rounded-full border border-[#2A2F36] bg-[#182433] px-2.5 py-0.5 text-[11px] font-black text-[#BFDBFE] active:scale-[0.98]"
      >
        {open ? "Đóng gợi ý" : "Đổi bài tương đương"}
      </button>

      {open ? (
        <div className="mt-2 space-y-2 rounded-[16px] border border-[#2A2F36] bg-[#0A0B0D] p-3">
          <div>
            <p className="text-[12px] font-black text-[#C8F31D]">Thay cho: {exerciseName}</p>
            <p className="text-[11px] text-[#8B919B]">
              {patternLabel} · {tierLabel}
            </p>
          </div>

          <div className="space-y-1.5">
            {suggestions.slice(0, 6).map((option) => (
              <form
                key={option.catalogItemId}
                action={swapAction}
                className="flex items-center justify-between gap-2 rounded-[12px] border border-[#1F2329] bg-[#14161A] px-2.5 py-2"
              >
                <input type="hidden" name="workoutDayExerciseId" value={workoutDayExerciseId} />
                <input type="hidden" name="newCatalogItemId" value={option.catalogItemId} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-black text-[#F4F5F7]">{option.name}</p>
                  <p className="truncate text-[11px] text-[#8B919B]">
                    {EQUIPMENT_SHORT_LABELS[option.equipment] ?? option.equipment}
                    {option.reasons.length > 0 ? ` · ${option.reasons.slice(0, 2).join(" · ")}` : ""}
                  </p>
                </div>
                <PendingButton
                  className="shrink-0 rounded-[10px] bg-[#C8F31D] px-2.5 py-1.5 text-[11px] font-black text-[#0A0B0D] active:scale-[0.98]"
                  pendingLabel="Đang đổi..."
                >
                  Chọn
                </PendingButton>
              </form>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
