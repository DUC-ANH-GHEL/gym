"use client";

import { useState } from "react";
import { AppSelect, PendingButton } from "@/components/ui";

const MODE_CARDS = [
  { value: "HYBRID", title: "Kết hợp (Khuyên dùng)", desc: "Luân phiên lịch + xoay biến thể bài" },
  { value: "EXERCISE_ROTATION", title: "Chỉ xoay bài", desc: "Giữ 1 khung lịch, đổi biến thể mỗi tuần" },
  { value: "PLAN_ROTATION", title: "Chỉ đổi lịch", desc: "Luân phiên giữa các lịch đã nạp" },
  { value: "STATIC", title: "Tắt xoay", desc: "Giữ cố định lịch tuần hiện tại" },
] as const;

const INTENSITY_PILLS = [
  { value: "CONSERVATIVE", label: "Giữ bài chính" },
  { value: "BALANCED", label: "Cân bằng" },
  { value: "VARIETY", label: "Đa dạng tối đa" },
] as const;

const SOURCE_OPTIONS = [
  { value: "PLANS_THEN_CATALOG", label: "Ưu tiên bài trong lịch đã nạp, thiếu lấy từ kho" },
  { value: "PLANS_ONLY", label: "Chỉ trộn chéo bài trong các lịch đã nạp" },
  { value: "CATALOG", label: "Lấy tự do trong toàn bộ kho bài tương đương" },
] as const;

export function RotationConfigForm({
  config,
  saveAction,
}: {
  config: {
    mode: string;
    planOrderMode: string;
    weeksPerPlan: number;
    variationIntensity: string;
    exerciseSource: string;
    avoidSameWeekDuplicates: boolean;
    avoidLastWeekSameDay: boolean;
    allowDayShuffle: boolean;
    autoRotateWeekly: boolean;
  };
  saveAction: (formData: FormData) => Promise<void>;
}) {
  const [mode, setMode] = useState(config.mode);
  const [intensity, setIntensity] = useState(config.variationIntensity);

  return (
    <form action={saveAction} className="space-y-3.5">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="variationIntensity" value={intensity} />

      <div className="space-y-2">
        <p className="text-[12px] font-black text-[#F9FAFB]">Chế độ xoay vòng</p>
        <div className="grid grid-cols-2 gap-2">
          {MODE_CARDS.map((card) => {
            const active = mode === card.value;
            return (
              <button
                key={card.value}
                type="button"
                onClick={() => setMode(card.value)}
                className={`rounded-[14px] border p-3 text-left transition active:scale-[0.98] ${
                  active ? "border-[#C8F31D] bg-[#18220E]" : "border-[#232730] bg-[#0D0F12]"
                }`}
              >
                <p className={`text-[12px] font-black ${active ? "text-[#C8F31D]" : "text-[#F9FAFB]"}`}>{card.title}</p>
                <p className="mt-0.5 text-[11px] leading-4 text-[#8B919B]">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {mode !== "STATIC" ? (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-[#8B919B]">Mức độ xoay bài</p>
          <div className="grid grid-cols-3 gap-1.5">
            {INTENSITY_PILLS.map((pill) => {
              const active = intensity === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setIntensity(pill.value)}
                  className={`min-h-[38px] rounded-[11px] border px-2 text-[11px] font-black transition active:scale-95 ${
                    active ? "border-[#C8F31D] bg-[#C8F31D] text-[#0A0B0D]" : "border-[#252A33] bg-[#0D0F12] text-[#9CA3AF]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <details className="rounded-[14px] border border-[#1F2329] bg-[#0D0F12] px-3.5 py-2.5">
        <summary className="cursor-pointer list-none text-[12px] font-black text-[#D1D5DB] [&::-webkit-details-marker]:hidden">
          Tùy chọn nâng cao (thứ tự lịch, chống trùng, tự xoay Thứ 2)
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#8B919B]">Thứ tự lịch</span>
              <AppSelect name="planOrderMode" defaultValue={config.planOrderMode} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[12px]">
                <option value="SEQUENTIAL">Tuần tự (A → B → C)</option>
                <option value="SHUFFLED">Ngẫu nhiên</option>
              </AppSelect>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#8B919B]">Đổi lịch mỗi</span>
              <AppSelect name="weeksPerPlan" defaultValue={String(config.weeksPerPlan)} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[12px]">
                <option value="1">1 tuần</option>
                <option value="2">2 tuần</option>
                <option value="3">3 tuần</option>
                <option value="4">4 tuần</option>
              </AppSelect>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#8B919B]">Nguồn lấy bài khi xoay</span>
            <AppSelect name="exerciseSource" defaultValue={config.exerciseSource} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[12px]">
              {SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </AppSelect>
          </label>

          <div className="space-y-1.5">
            <label className="flex min-h-[40px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[12px] font-bold text-[#F4F5F7]">
              <input type="checkbox" name="avoidSameWeekDuplicates" defaultChecked={config.avoidSameWeekDuplicates} className="h-4 w-4 accent-[#C8F31D]" />
              Khử trùng trong cùng tuần
            </label>
            <label className="flex min-h-[40px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[12px] font-bold text-[#F4F5F7]">
              <input type="checkbox" name="avoidLastWeekSameDay" defaultChecked={config.avoidLastWeekSameDay} className="h-4 w-4 accent-[#C8F31D]" />
              Tránh lặp lại đúng bài thứ đó tuần trước
            </label>
            <label className="flex min-h-[40px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[12px] font-bold text-[#F4F5F7]">
              <input type="checkbox" name="allowDayShuffle" defaultChecked={config.allowDayShuffle} className="h-4 w-4 accent-[#C8F31D]" />
              Xáo thứ tự buổi giữa các tuần (giữ nghỉ ≥48h)
            </label>
            <label className="flex min-h-[40px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[12px] font-bold text-[#F4F5F7]">
              <input type="checkbox" name="autoRotateWeekly" defaultChecked={config.autoRotateWeekly} className="h-4 w-4 accent-[#C8F31D]" />
              Tự động cập nhật khi sang Thứ 2 tuần mới
            </label>
          </div>
        </div>
      </details>

      <div className="grid grid-cols-1 gap-2 pt-1">
        <PendingButton
          name="applyNow"
          value="1"
          className="min-h-[46px] w-full rounded-[14px] bg-[#C8F31D] px-4 text-[14px] font-black text-[#0A0B0D] active:scale-[0.98]"
          pendingLabel="Đang áp dụng..."
        >
          Lưu &amp; áp dụng ngay cho tuần này
        </PendingButton>
        <PendingButton
          name="applyNow"
          value="0"
          className="min-h-[40px] w-full rounded-[12px] border border-[#2A2F36] bg-[#0D0F12] px-4 text-[12px] font-bold text-[#9CA3AF]"
          pendingLabel="Đang lưu..."
        >
          Chỉ lưu (áp dụng từ tuần sau)
        </PendingButton>
      </div>
    </form>
  );
}
