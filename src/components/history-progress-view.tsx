"use client";

import Link from "next/link";
import { useState } from "react";
import { formatWorkoutWeightKg } from "@/lib/workout-set-entry";

export type ProgressSessionSummary = {
  id: string;
  title: string;
  dateLabel: string;
  dayOfMonth: number | null;
  exerciseCount: number;
  completedSets: number;
  totalSets: number;
  isCompleted: boolean;
};

export type ProgressPrItem = {
  key: string;
  name: string;
  muscleGroup: string | null;
  bestWeightKg: number;
  deltaKg: number;
  history: { dateLabel: string; weightKg: number }[];
};

export function HistoryProgressView({
  monthNumber,
  yearNumber,
  daysInMonth,
  firstWeekdayOffset,
  todayDayOfMonth,
  weekStreak,
  thisMonthCount,
  thisWeekCount,
  thisWeekTarget,
  improvedPrCount,
  sessionsByDay,
  prItems,
  recentSessions,
}: {
  monthNumber: number;
  yearNumber: number;
  daysInMonth: number;
  firstWeekdayOffset: number;
  todayDayOfMonth: number;
  weekStreak: number;
  thisMonthCount: number;
  thisWeekCount: number;
  thisWeekTarget: number;
  improvedPrCount: number;
  sessionsByDay: Record<number, ProgressSessionSummary>;
  prItems: ProgressPrItem[];
  recentSessions: ProgressSessionSummary[];
}) {
  const trainedDays = Object.keys(sessionsByDay)
    .map(Number)
    .sort((a, b) => b - a);
  const [selectedDay, setSelectedDay] = useState<number | null>(trainedDays[0] ?? null);
  const [subtab, setSubtab] = useState<"pr" | "logs">(prItems.length > 0 ? "pr" : "logs");
  const [expandedPr, setExpandedPr] = useState<string | null>(prItems[0]?.key ?? null);

  const selectedSession = selectedDay !== null ? sessionsByDay[selectedDay] ?? null : null;

  return (
    <div className="space-y-3.5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[24px] font-black leading-none tracking-[-0.03em] text-[#F4F5F7]">Tiến độ</h1>
        {weekStreak > 0 ? (
          <span className="shrink-0 rounded-full border border-[#C8F31D]/35 bg-[#C8F31D]/12 px-2.5 py-1 text-[11px] font-black text-[#C8F31D]">
            🔥 {weekStreak} tuần liên tiếp
          </span>
        ) : null}
      </header>

      {/* 3 Compact Summary KPIs */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[16px] border border-[#1F2329] bg-[#131519] p-3">
          <p className="text-[11px] font-bold text-[#8B919B]">Tháng {monthNumber}</p>
          <p className="mt-1 text-[20px] font-black leading-none tabular-nums text-[#C8F31D]">
            {thisMonthCount} <span className="text-[11px] font-bold text-[#9CA3AF]">buổi</span>
          </p>
        </div>
        <div className="rounded-[16px] border border-[#1F2329] bg-[#131519] p-3">
          <p className="text-[11px] font-bold text-[#8B919B]">Tuần này</p>
          <p className="mt-1 text-[20px] font-black leading-none tabular-nums text-[#F9FAFB]">
            {thisWeekCount}
            <span className="text-[12px] font-bold text-[#8B919B]">/{thisWeekTarget}</span>
          </p>
        </div>
        <div className="rounded-[16px] border border-[#1F2329] bg-[#131519] p-3">
          <p className="text-[11px] font-bold text-[#8B919B]">Lên tạ</p>
          <p className="mt-1 text-[20px] font-black leading-none tabular-nums text-[#F9FAFB]">
            {improvedPrCount} <span className="text-[11px] font-bold text-[#C8F31D]">bài ↑</span>
          </p>
        </div>
      </div>

      {/* Monthly Attendance Calendar */}
      <section className="rounded-[20px] border border-[#1F2329] bg-[#131519] p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-black text-[#F9FAFB]">
            Lịch đi tập · Tháng {monthNumber}/{yearNumber}
          </h2>
          <span className="text-[11px] font-semibold text-[#8B919B]">Chạm ngày xanh</span>
        </div>

        <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#6B7280]">
          <span>T2</span>
          <span>T3</span>
          <span>T4</span>
          <span>T5</span>
          <span>T6</span>
          <span>T7</span>
          <span>CN</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekdayOffset }, (_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const hasLog = Boolean(sessionsByDay[day]);
            const isSelected = selectedDay === day;
            const isToday = day === todayDayOfMonth;

            let cellClass = "bg-[#1A1E25] text-[#6B7280] opacity-60";
            if (hasLog && isSelected) {
              cellClass = "bg-[#C8F31D] text-[#0A0B0D] font-black ring-2 ring-[#C8F31D]/40";
            } else if (hasLog) {
              cellClass = "border border-[#C8F31D]/40 bg-[#C8F31D]/20 text-[#C8F31D] font-black";
            } else if (isToday) {
              cellClass = "border border-[#6B7280] bg-[#1A1E25] text-[#F9FAFB] font-bold";
            }

            return (
              <button
                key={day}
                type="button"
                disabled={!hasLog}
                onClick={() => setSelectedDay(day)}
                className={`h-8 w-full rounded-[10px] text-[12px] tabular-nums transition ${cellClass} ${hasLog ? "active:scale-90" : ""}`}
              >
                {day}
              </button>
            );
          })}
        </div>

        {selectedSession ? (
          <Link
            href={`/history/${selectedSession.id}`}
            className="mt-3 flex items-center justify-between gap-2 rounded-[14px] border border-[#C8F31D]/30 bg-[#171F0E] px-3 py-2.5 transition active:scale-[0.98]"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[#C8F31D]">{selectedSession.dateLabel}</p>
              <p className="truncate text-[14px] font-black text-[#F9FAFB]">{selectedSession.title}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-bold text-[#D1D5DB]">
                {selectedSession.exerciseCount} bài · {selectedSession.completedSets}/{selectedSession.totalSets} set
              </p>
              <p className="text-[11px] font-black text-[#C8F31D]">Chi tiết →</p>
            </div>
          </Link>
        ) : (
          <p className="mt-3 text-center text-[12px] font-semibold text-[#8B919B]">
            Tháng này chưa có buổi tập nào được lưu.
          </p>
        )}
      </section>

      {/* Sub-tabs: Tăng tạ (PR) vs Buổi gần đây */}
      <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border border-[#1F2329] bg-[#131519] p-1">
        <button
          type="button"
          onClick={() => setSubtab("pr")}
          className={`rounded-[11px] py-2 text-[12px] font-black transition ${
            subtab === "pr" ? "bg-[#C8F31D] text-[#0A0B0D]" : "text-[#9CA3AF]"
          }`}
        >
          Tăng tạ (PR)
        </button>
        <button
          type="button"
          onClick={() => setSubtab("logs")}
          className={`rounded-[11px] py-2 text-[12px] font-black transition ${
            subtab === "logs" ? "bg-[#C8F31D] text-[#0A0B0D]" : "text-[#9CA3AF]"
          }`}
        >
          Buổi gần đây
        </button>
      </div>

      {subtab === "pr" ? (
        prItems.length === 0 ? (
          <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-5 text-center text-[13px] font-semibold text-[#8B919B]">
            Chưa có dữ liệu mức tạ. Hoàn thành bài tập để theo dõi mức tăng tạ (PR) tại đây.
          </div>
        ) : (
          <div className="space-y-2">
            {prItems.map((item) => {
              const isOpen = expandedPr === item.key;
              const maxWeight = Math.max(...item.history.map((h) => h.weightKg), 1);
              const deltaLabel =
                item.deltaKg > 0
                  ? `+${formatWorkoutWeightKg(item.deltaKg)} kg`
                  : item.deltaKg < 0
                    ? `${formatWorkoutWeightKg(item.deltaKg)} kg`
                    : item.history.length > 1
                      ? "Giữ mức"
                      : "Mới tập";

              return (
                <div key={item.key} className="overflow-hidden rounded-[18px] border border-[#1F2329] bg-[#131519]">
                  <button
                    type="button"
                    onClick={() => setExpandedPr(isOpen ? null : item.key)}
                    className="flex w-full items-center justify-between gap-2 p-3.5 text-left transition active:bg-[#191C22]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-black text-[#F9FAFB]">{item.name}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#8B919B]">
                        {item.muscleGroup || "Chưa có nhóm cơ"} · {item.history.length} buổi
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-black tabular-nums text-[#F9FAFB]">
                        {formatWorkoutWeightKg(item.bestWeightKg)} kg
                      </p>
                      <p
                        className={`text-[11px] font-black ${
                          item.deltaKg > 0 ? "text-[#C8F31D]" : "text-[#8B919B]"
                        }`}
                      >
                        {deltaLabel}
                      </p>
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="space-y-1.5 border-t border-white/5 bg-[#0D0F12] px-3.5 py-2.5">
                      {item.history.slice(-6).map((point, idx) => {
                        const pct = Math.max(12, Math.round((point.weightKg / maxWeight) * 100));
                        return (
                          <div key={`${item.key}-${idx}`} className="flex items-center gap-2 text-[11px]">
                            <span className="w-11 shrink-0 font-bold tabular-nums text-[#8B919B]">{point.dateLabel}</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1C2027]">
                              <div className="h-full rounded-full bg-[#C8F31D]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-12 shrink-0 text-right font-black tabular-nums text-[#F4F5F7]">
                              {formatWorkoutWeightKg(point.weightKg)} kg
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )
      ) : recentSessions.length === 0 ? (
        <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-5 text-center text-[13px] font-semibold text-[#8B919B]">
          Chưa có buổi tập nào được lưu.
        </div>
      ) : (
        <div className="space-y-2">
          {recentSessions.map((session) => (
            <Link
              key={session.id}
              href={`/history/${session.id}`}
              className="flex items-center justify-between gap-2 rounded-[16px] border border-[#1F2329] bg-[#131519] px-3.5 py-3 transition active:scale-[0.98]"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-black text-[#F9FAFB]">{session.title}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#8B919B]">
                  {session.dateLabel} · {session.exerciseCount} bài
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-[12px] font-black ${session.isCompleted ? "text-[#C8F31D]" : "text-[#F59E0B]"}`}>
                  {session.isCompleted ? "Đã xong" : "Đang dở"}
                </p>
                <p className="text-[11px] font-semibold tabular-nums text-[#8B919B]">
                  {session.completedSets}/{session.totalSets} set
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
