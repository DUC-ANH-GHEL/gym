"use client";

import { useState } from "react";
import { CatalogPickerPanel } from "@/components/catalog-picker-panel";
import { EquivalentExerciseSwap } from "@/components/equivalent-exercise-swap";
import { AppButton, AppInput, PendingButton } from "@/components/ui";
import type { CatalogPickerItem } from "@/lib/catalog-picker";
import type { SwapSuggestion } from "@/lib/schedule-rotation-engine";

export type ScheduleDayExerciseView = {
  id: string;
  catalogItemId: string;
  name: string;
  muscleGroup: string | null;
  setLabel: string;
  setCount: number;
  patternLabel: string;
  tierLabel: string;
  suggestions: SwapSuggestion[];
};

export function ScheduleDayPanel({
  dayOfWeek,
  dayLabel,
  title,
  rawTitle,
  isRestDay,
  isTodayEffective,
  overrideSummary,
  yesterdayNote,
  errorMessage,
  exercises,
  catalogItems,
  updateDayAction,
  addExerciseAction,
  removeExerciseAction,
  moveExerciseAction,
  swapExerciseAction,
  trainTodayAction,
  resetOverrideAction,
}: {
  dayOfWeek: number;
  dayLabel: string;
  title: string;
  rawTitle: string;
  isRestDay: boolean;
  isTodayEffective: boolean;
  overrideSummary: string | null;
  yesterdayNote: string | null;
  errorMessage: string | null;
  exercises: ScheduleDayExerciseView[];
  catalogItems: CatalogPickerItem[];
  updateDayAction: (formData: FormData) => Promise<void>;
  addExerciseAction: (formData: FormData) => Promise<void>;
  removeExerciseAction: (formData: FormData) => Promise<void>;
  moveExerciseAction: (formData: FormData) => Promise<void>;
  swapExerciseAction: (formData: FormData) => Promise<void>;
  trainTodayAction: (formData: FormData) => Promise<void>;
  resetOverrideAction: (formData: FormData) => Promise<void>;
}) {
  const [editMode, setEditMode] = useState(false);
  const [restChecked, setRestChecked] = useState(isRestDay);
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  const totalSets = exercises.reduce((sum, item) => sum + item.setCount, 0);
  const existingIds = exercises.map((item) => item.catalogItemId);

  return (
    <>
      <section className="overflow-hidden rounded-[22px] border border-[#1F2329] bg-[#131519]">
        {overrideSummary ? (
          <div className="flex items-center justify-between gap-2 border-b border-white/5 bg-[#1B2208] px-3.5 py-2">
            <p className="min-w-0 text-[12px] font-bold leading-4 text-[#D9F99D]">{overrideSummary}</p>
            <form action={resetOverrideAction} className="shrink-0">
              <PendingButton
                className="rounded-full border border-[#C8F31D]/45 px-2.5 py-1 text-[11px] font-black text-[#C8F31D] active:scale-95"
                pendingLabel="Đang hủy..."
              >
                Hoàn tác
              </PendingButton>
            </form>
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-2 border-b border-white/5 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-[11px] font-black uppercase tracking-[0.02em] text-[#C8F31D]">{dayLabel}</span>
              {!isRestDay ? (
                <span className="text-[11px] font-bold text-[#6B7280]">
                  · {exercises.length} bài · {totalSets} set
                </span>
              ) : null}
            </div>
            <h2 className="mt-0.5 truncate text-[19px] font-black leading-tight text-[#F9FAFB]">{title}</h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setRestChecked(isRestDay);
              setEditMode((prev) => !prev);
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-black transition active:scale-95 ${
              editMode
                ? "bg-[#C8F31D] text-[#0A0B0D]"
                : "border border-[#2A2F36] bg-[#181C23] text-[#E5E7EB]"
            }`}
          >
            {editMode ? "Xong" : "Sửa"}
          </button>
        </div>

        {yesterdayNote ? (
          <p className="border-b border-white/5 px-3.5 py-2 text-[12px] leading-4 text-[#8B919B]">{yesterdayNote}</p>
        ) : null}

        {errorMessage ? (
          <p className="border-b border-white/5 bg-[#2A1010] px-3.5 py-2.5 text-[12px] font-bold leading-5 text-[#FCA5A5]">
            {errorMessage}
          </p>
        ) : null}

        {editMode ? (
          <form action={updateDayAction} className="space-y-2.5 border-b border-white/5 bg-[#0D0F12] px-3.5 py-3">
            <input type="hidden" name="dayOfWeek" value={dayOfWeek} />
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#8B919B]">Tên buổi tập</span>
              <AppInput
                name="title"
                defaultValue={rawTitle}
                placeholder="Tên buổi tập"
                className="min-h-[42px] border-[#252A33] bg-[#14171D] text-[14px]"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[#1F2329] bg-[#14171D] px-3">
              <span className="text-[13px] font-bold text-[#E5E7EB]">Đánh dấu là ngày nghỉ</span>
              <span className="relative inline-flex items-center">
                <input
                  type="checkbox"
                  name="isRestDay"
                  checked={restChecked}
                  onChange={(event) => setRestChecked(event.target.checked)}
                  className="peer sr-only"
                />
                <span className="h-6 w-11 rounded-full bg-[#2A2F36] transition peer-checked:bg-[#C8F31D]" />
                <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#9CA3AF] transition-all peer-checked:left-[22px] peer-checked:bg-[#0A0B0D]" />
              </span>
            </label>

            <AppButton className="min-h-[44px] w-full text-[14px]" pendingLabel="Đang lưu...">
              Lưu tên &amp; trạng thái buổi
            </AppButton>
          </form>
        ) : null}

        {!editMode && !isRestDay && exercises.length > 0 && !isTodayEffective ? (
          <form action={trainTodayAction} className="border-b border-white/5 px-3.5 py-2.5">
            <input type="hidden" name="dayOfWeek" value={dayOfWeek} />
            <PendingButton
              className="min-h-[44px] w-full rounded-[14px] bg-[#C8F31D] px-4 text-[14px] font-black text-[#0A0B0D] active:scale-[0.98]"
              pendingLabel="Đang chuyển..."
            >
              Tập lịch {dayLabel} hôm nay
            </PendingButton>
            <p className="mt-1 text-center text-[11px] text-[#8B919B]">Chỉ áp dụng hôm nay, lịch tuần không đổi.</p>
          </form>
        ) : null}

        {isRestDay ? (
          <div className="px-4 py-8 text-center">
            <p className="text-[15px] font-black text-[#F4F5F7]">Ngày nghỉ hồi phục</p>
            <p className="mt-1 text-[12px] leading-5 text-[#8B919B]">
              Bấm nút <strong className="text-[#E5E7EB]">Sửa</strong> ở góc trên nếu muốn chuyển thành ngày tập.
            </p>
          </div>
        ) : exercises.length === 0 ? (
          <div className="px-4 py-7 text-center">
            <p className="text-[14px] font-bold text-[#B6BBC4]">Buổi này chưa có bài tập nào.</p>
            <button
              type="button"
              onClick={() => setAddSheetOpen(true)}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[#C8F31D] px-4 text-[14px] font-black text-[#0A0B0D] active:scale-95"
            >
              + Thêm bài đầu tiên
            </button>
          </div>
        ) : (
          <>
            <div>
              {exercises.map((entry, index) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-2.5 border-b border-white/5 px-3.5 py-2.5 last:border-b-0"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-[#1B1F27] text-[12px] font-black text-[#9CA3AF]">
                    {index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-black leading-tight text-[#F9FAFB]">{entry.name}</p>
                    <p className="mt-0.5 truncate text-[12px] font-semibold text-[#8B919B]">
                      {entry.muscleGroup || "Chưa có nhóm cơ"} · <span className="text-[#D1D5DB]">{entry.setLabel}</span>
                    </p>
                  </div>

                  {editMode ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <form action={moveExerciseAction}>
                        <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                        <input type="hidden" name="direction" value="up" />
                        <PendingButton
                          disabled={index === 0}
                          aria-label="Đưa bài lên"
                          className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#252A33] bg-[#16191F] text-[13px] font-bold text-[#D1D5DB] disabled:opacity-30 active:scale-95"
                          pendingLabel="·"
                        >
                          ↑
                        </PendingButton>
                      </form>
                      <form action={moveExerciseAction}>
                        <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                        <input type="hidden" name="direction" value="down" />
                        <PendingButton
                          disabled={index === exercises.length - 1}
                          aria-label="Đưa bài xuống"
                          className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#252A33] bg-[#16191F] text-[13px] font-bold text-[#D1D5DB] disabled:opacity-30 active:scale-95"
                          pendingLabel="·"
                        >
                          ↓
                        </PendingButton>
                      </form>
                      <form action={removeExerciseAction}>
                        <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                        <PendingButton
                          aria-label={`Xóa ${entry.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#7F1D1D]/70 bg-[#3B0C0C] text-[12px] font-black text-[#FCA5A5] active:scale-95"
                          pendingLabel="·"
                        >
                          ✕
                        </PendingButton>
                      </form>
                    </div>
                  ) : (
                    <EquivalentExerciseSwap
                      compact
                      workoutDayExerciseId={entry.id}
                      exerciseName={entry.name}
                      patternLabel={entry.patternLabel}
                      tierLabel={entry.tierLabel}
                      suggestions={entry.suggestions}
                      swapAction={swapExerciseAction}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-white/5 p-3">
              <button
                type="button"
                onClick={() => setAddSheetOpen(true)}
                className="flex min-h-[44px] w-full items-center justify-center rounded-[14px] border border-dashed border-[#2F3640] bg-[#0D0F12] text-[13px] font-extrabold text-[#C8F31D] transition hover:border-[#C8F31D]/60 active:scale-[0.98]"
              >
                + Thêm bài tập
              </button>
            </div>
          </>
        )}
      </section>

      {addSheetOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 px-2 pb-[calc(76px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))] backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddSheetOpen(false)}
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[24px] border border-[#1F2329] bg-[#0A0B0D] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#1F2329] px-4 py-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-black text-[#F9FAFB]">Thêm bài tập</h3>
                <p className="truncate text-[12px] font-semibold text-[#8B919B]">
                  Vào {dayLabel} · {title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddSheetOpen(false)}
                className="shrink-0 rounded-full border border-[#2A2F36] bg-[#16191F] px-3.5 py-1.5 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
              <form action={addExerciseAction}>
                <input type="hidden" name="dayOfWeek" value={dayOfWeek} />
                <CatalogPickerPanel
                  items={catalogItems}
                  existingIds={existingIds}
                  title={`Chọn bài cho ${dayLabel}`}
                  description="Chạm chọn một hoặc nhiều bài rồi bấm Thêm."
                  submitLabel="Thêm"
                  emptyLabel="Không tìm thấy bài phù hợp để thêm cho buổi này."
                  showSetInputs
                />
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
