import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getEffectiveTrainingDay, getYesterdayOverride } from "@/lib/day-override";
import { resetTodayScheduleAction, trainScheduleDayTodayAction } from "@/lib/day-override-actions";
import { AppButton, AppInput, PendingButton } from "@/components/ui";
import { AppShell } from "@/components/app-shell";
import { CatalogPickerPanel } from "@/components/catalog-picker-panel";
import { EquivalentExerciseSwap } from "@/components/equivalent-exercise-swap";
import { formatIsoWeekLabel, getIsoWeekKeyInTimeZone } from "@/lib/date";
import {
  getExerciseTierLabel,
  getMovementPatternLabel,
  resolveExerciseClassification,
} from "@/lib/exercise-classification";
import { suggestSwapOptionsForExercise } from "@/lib/schedule-rotation-engine";
import { buildScheduleSummary, getFriendlyWorkoutTitle } from "@/lib/schedule-summary";
import { rerollCurrentWeekScheduleAction, swapScheduleExerciseAction } from "@/lib/user-plan-actions";
import { ensureAutoWeeklySchedule, getClassifiedActiveCatalog } from "@/lib/user-plans";
import {
  addCatalogItemToDayAction,
  moveWorkoutDayExerciseAction,
  removeExerciseFromDayAction,
  updateWorkoutDayAction,
} from "@/lib/schedule-actions";

type SearchParams = {
  day?: string | string[];
  error?: string | string[];
  applied?: string | string[];
  rerolled?: string | string[];
  swapped?: string | string[];
};

const ROTATION_MODE_LABELS: Record<string, string> = {
  STATIC: "Cố định (Tắt xoay)",
  PLAN_ROTATION: "Luân phiên nhiều lịch",
  EXERCISE_ROTATION: "Xoay bài chuẩn sinh cơ học",
  HYBRID: "Kết hợp: Đa lịch + Xoay bài",
};

const DAY_LABELS: Record<number, string> = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

function getFirstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getSelectedDayOfWeek(params: SearchParams, fallbackDayOfWeek: number) {
  const parsed = Number(getFirstParam(params.day));
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 6 ? parsed : fallbackDayOfWeek;
}

function getMuscleSummary(
  exercises: {
    catalogItem: { muscleGroup: string | null };
  }[],
) {
  const groups = Array.from(new Set(exercises.map((entry) => entry.catalogItem.muscleGroup).filter(Boolean)));
  if (groups.length === 0) {
    return "Chưa có nhóm cơ";
  }

  return groups.slice(0, 3).join(", ");
}

function getSetLabel(sets: { targetReps: number | null }[]) {
  const reps = sets.map((set) => set.targetReps).filter((value): value is number => value !== null);
  const repsLabel =
    reps.length === 0 ? "" : Math.min(...reps) === Math.max(...reps) ? ` × ${reps[0]} reps` : ` × ${Math.min(...reps)}-${Math.max(...reps)} reps`;

  return `${sets.length} set${repsLabel}`;
}

export default async function SchedulePage({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const params = (await searchParams) ?? {};
  const user = await requireUser();
  const timezone = user.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();
  await ensureAutoWeeklySchedule(user.id, now, timezone);

  const [workoutDays, catalogItems, classifiedCatalog, profile, rotationConfig, userPlansCount] = await Promise.all([
    prisma.workoutDay.findMany({
      where: { userId: user.id },
      orderBy: { dayOfWeek: "asc" },
      include: {
        exercises: {
          orderBy: { orderIndex: "asc" },
          include: {
            catalogItem: true,
            sets: { orderBy: { setIndex: "asc" } },
          },
        },
      },
    }),
    prisma.exerciseCatalogItem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    getClassifiedActiveCatalog(),
    prisma.gymProfile.findUnique({
      where: { userId: user.id },
      include: { appliedWorkoutTemplate: true },
    }),
    prisma.userRotationConfig.findUnique({
      where: { userId: user.id },
      select: { mode: true, currentWeekKey: true },
    }),
    prisma.userWorkoutPlan.count({ where: { userId: user.id } }),
  ]);

  const currentWeekKey = getIsoWeekKeyInTimeZone(now, timezone);
  const { actualDayOfWeek, dayOfWeek: todayDayOfWeek, isOverride } = await getEffectiveTrainingDay(user.id, now, timezone);
  const selectedDayOfWeek = getSelectedDayOfWeek(params, todayDayOfWeek);
  const errorParam = getFirstParam(params.error);
  const yesterdayOverride = await getYesterdayOverride(user.id, now, timezone);
  const yesterdayNote = yesterdayOverride
    ? `Hôm qua (${DAY_LABELS[yesterdayOverride.actualDayOfWeek]}) bạn đã tập lịch của ${DAY_LABELS[yesterdayOverride.sourceDayOfWeek]}.`
    : null;
  const summary = buildScheduleSummary({ selectedDayOfWeek, workoutDays });
  const selectedDay = summary.selectedDay;
  const todayDay = workoutDays.find((day) => day.dayOfWeek === todayDayOfWeek) ?? selectedDay;
  const todayTitle = todayDay ? getFriendlyWorkoutTitle(todayDay.title) : "Chưa có lịch";
  const selectedDayTitle = selectedDay ? getFriendlyWorkoutTitle(selectedDay.title) : "";
  const weekCatalogItemIds = new Set(workoutDays.flatMap((d) => d.exercises.map((e) => e.catalogItemId)));
  const selectedDayCatalogItemIds = new Set(selectedDay?.exercises.map((e) => e.catalogItemId) ?? []);
  const activeMode = rotationConfig?.mode ?? "STATIC";

  return (
    <AppShell>
      <div className="space-y-5">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[28px] font-black leading-none tracking-[-0.04em] text-[#F4F5F7]">Lịch tập</h1>
            <p className="mt-2 max-w-[250px] text-[14px] leading-5 text-[#B6BBC4]">
              Xem cả tuần, chạm một ngày để xem hoặc chỉnh buổi đó.
            </p>
          </div>
          <Link
            href="/schedule/templates"
            className="shrink-0 rounded-[16px] bg-[#C8F31D] px-4 py-3 text-center text-[13px] font-black leading-tight text-[#0A0B0D] active:scale-[0.98]"
          >
            Đổi
            <br />
            mẫu
          </Link>
        </header>

        {getFirstParam(params.applied) === "1" ? (
          <p className="rounded-[16px] border border-[#C8F31D]/40 bg-[#183421] px-4 py-3 text-[14px] font-bold leading-5 text-[#D1FAE5]">
            Đã đổi mẫu{profile?.appliedWorkoutTemplate ? `: ${profile.appliedWorkoutTemplate.name}` : ""}. Lịch tuần đã được cập nhật.
          </p>
        ) : null}

        {getFirstParam(params.rerolled) === "1" ? (
          <p className="rounded-[16px] border border-[#C8F31D]/40 bg-[#183421] px-4 py-3 text-[14px] font-bold leading-5 text-[#D1FAE5]">
            Đã xáo phương án mới cho tuần này (buổi đã tập dở hôm nay được giữ nguyên).
          </p>
        ) : null}

        {getFirstParam(params.swapped) === "1" ? (
          <p className="rounded-[16px] border border-[#C8F31D]/40 bg-[#183421] px-4 py-3 text-[14px] font-bold leading-5 text-[#D1FAE5]">
            Đã đổi sang bài tập tương đương và cập nhật mức tạ gợi ý của bài mới.
          </p>
        ) : null}

        <section className="rounded-[24px] border border-[#C8F31D]/35 bg-[linear-gradient(145deg,rgba(34,197,94,0.18),rgba(14,165,233,0.10)_42%,#14161A_74%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-black uppercase tracking-[0.03em] text-[#C8F31D]">Hôm nay</p>
              <h2 className="mt-1 truncate text-[21px] font-black leading-tight tracking-[-0.03em] text-[#F4F5F7]">
                {todayTitle}
              </h2>
            </div>
            <span className="shrink-0 rounded-full border border-[#C8F31D]/25 bg-[#080D12]/50 px-3 py-1.5 text-[12px] font-black text-[#C8F31D]">
              {todayDay?.exercises.length ?? 0} bài
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="min-w-0 rounded-[16px] border border-white/5 bg-[#080D12]/40 p-3">
              <strong className="block text-[18px] leading-none text-[#F4F5F7]">{summary.stats.exerciseCount}</strong>
              <span className="mt-1 block text-[11px] leading-tight text-[#A7B3C2]">bài trong tuần</span>
            </div>
            <div className="min-w-0 rounded-[16px] border border-white/5 bg-[#080D12]/40 p-3">
              <strong className="block text-[18px] leading-none text-[#F4F5F7]">{summary.stats.trainingDayCount}</strong>
              <span className="mt-1 block text-[11px] leading-tight text-[#A7B3C2]">buổi tập</span>
            </div>
            <div className="min-w-0 rounded-[16px] border border-white/5 bg-[#080D12]/40 p-3">
              <strong className="block text-[18px] leading-none text-[#F4F5F7]">{summary.stats.restDayCount}</strong>
              <span className="mt-1 block text-[11px] leading-tight text-[#A7B3C2]">ngày nghỉ</span>
            </div>
          </div>

          {yesterdayNote ? <p className="mt-3 text-[12px] leading-4 text-[#8B919B]">{yesterdayNote}</p> : null}

          {isOverride ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] border border-white/5 bg-[#080D12]/40 px-3 py-2">
              <p className="min-w-0 text-[13px] leading-5 text-[#B6BBC4]">
                Hôm nay ({DAY_LABELS[actualDayOfWeek]}) đang tập theo lịch <b className="text-[#F4F5F7]">{DAY_LABELS[todayDayOfWeek]}</b>. Lịch tuần không đổi.
              </p>
              <form action={resetTodayScheduleAction}>
                <PendingButton className="shrink-0 rounded-[12px] border border-[#2A2F36] bg-[#14161A] px-3 py-2 text-[12px] font-black text-[#B6BBC4]" pendingLabel="Đang đổi...">
                  Bỏ
                </PendingButton>
              </form>
            </div>
          ) : null}

          <Link
            href="/today"
            className="mt-4 flex min-h-[50px] w-full items-center justify-center rounded-[18px] bg-[#C8F31D] px-4 py-3 text-[16px] font-black text-[#0A0B0D] shadow-[0_10px_24px_rgba(34,197,94,0.28)] active:scale-[0.99]"
          >
            Bắt đầu buổi tập
          </Link>
        </section>

        <div className="space-y-2">
          <div className="rounded-[18px] border border-[#1F2329] bg-[#14161A] p-4">
            <div className="flex items-start justify-between gap-3">
              <Link href="/schedule/plans" className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-[#C8F31D]">
                  {formatIsoWeekLabel(currentWeekKey)} · {ROTATION_MODE_LABELS[activeMode] ?? activeMode}
                </span>
                <span className="mt-0.5 block truncate text-[15px] font-black text-[#F4F5F7]">
                  Bộ lịch xoay vòng ({userPlansCount} lịch đã nạp)
                </span>
                <span className="mt-0.5 block text-[12px] text-[#8B919B]">
                  Chống trùng T4–T7 & tránh lặp tuần trước
                </span>
              </Link>
              <Link
                href="/schedule/plans"
                className="shrink-0 rounded-[12px] bg-[#182433] px-3 py-2 text-[12px] font-black text-[#DBEAFE]"
              >
                Quản lý →
              </Link>
            </div>
            {activeMode !== "STATIC" && userPlansCount > 0 ? (
              <form action={rerollCurrentWeekScheduleAction} className="mt-3 border-t border-white/5 pt-3">
                <input type="hidden" name="returnTo" value="/schedule" />
                <PendingButton
                  className="min-h-[40px] w-full rounded-[12px] border border-[#C8F31D]/35 bg-[#183421] px-3 text-[13px] font-black text-[#C8F31D] active:scale-[0.99]"
                  pendingLabel="Đang xáo tuần..."
                >
                  Xáo phương án khác cho tuần này
                </PendingButton>
              </form>
            ) : null}
          </div>

          <Link
            href="/schedule/templates"
            className="flex items-center justify-between gap-3 rounded-[18px] border border-[#1F2329] bg-[#14161A] px-4 py-3 active:scale-[0.99]"
          >
            <span className="min-w-0">
              <span className="block text-[12px] font-bold text-[#8B919B]">Mẫu đang dùng</span>
              <span className="block truncate text-[15px] font-black text-[#F4F5F7]">
                {profile?.appliedWorkoutTemplate?.name ?? "Lịch tự tạo"}
              </span>
            </span>
            <span className="shrink-0 text-[13px] font-black text-[#C8F31D]">Đổi / nạp mẫu →</span>
          </Link>
        </div>

        <section className="space-y-3">
          <h2 className="text-[18px] font-black tracking-[-0.02em] text-[#F4F5F7]">Tuần của tôi</h2>

          <div className="grid grid-cols-7 gap-1.5">
            {summary.weekDays.map((day) => (
              <Link
                key={day.dayOfWeek}
                href={`/schedule?day=${day.dayOfWeek}`}
                className={`min-w-0 rounded-[18px] border px-1.5 py-2 text-center ${
                  day.isSelected
                    ? "border-[#C8F31D] bg-[#183421] outline outline-2 outline-offset-2 outline-[#C8F31D]"
                    : day.isRestDay
                      ? "border-[#1F2329] bg-[#14161A]/70 opacity-70"
                      : "border-[#C8F31D]/50 bg-[#183421]"
                }`}
              >
                <b className="block text-[12px] leading-5 text-[#F4F5F7]">{day.shortName}</b>
                <span className="block truncate text-[11px] leading-4 text-[#B6BBC4]">{day.shortTitle}</span>
              </Link>
            ))}
          </div>
        </section>

        {selectedDay ? (
          <section className="overflow-hidden rounded-[22px] border border-[#1F2329] bg-[#14161A]">
            <div className="flex items-start justify-between gap-3 border-b border-white/5 p-4">
              <div className="min-w-0">
                <h2 className="text-[18px] font-black leading-tight tracking-[-0.02em] text-[#F4F5F7]">
                  {DAY_LABELS[selectedDay.dayOfWeek]} · {selectedDayTitle}
                </h2>
                <p className="mt-1 text-[13px] leading-5 text-[#B6BBC4]">
                  {selectedDay.isRestDay
                    ? "Ngày này đang để nghỉ. Bấm sửa lịch nếu muốn đổi thành buổi tập."
                    : `${getMuscleSummary(selectedDay.exercises)}. Có thể đổi thứ tự trong phần sửa lịch.`}
                </p>
              </div>
              <Link
                href="#them-bai"
                className="shrink-0 rounded-[14px] border border-[#2A2F36] bg-[#182433] px-4 py-3 text-[14px] font-black text-[#B6BBC4]"
              >
                Thêm
              </Link>
            </div>

            {yesterdayOverride && selectedDay.dayOfWeek === yesterdayOverride.sourceDayOfWeek ? (
              <p className="border-b border-white/5 px-4 py-2 text-[12px] leading-4 text-[#8B919B]">{yesterdayNote}</p>
            ) : null}

            {errorParam === "started" ? (
              <p className="border-b border-white/5 px-4 py-3 text-[13px] font-bold leading-5 text-[#FCA5A5]">
                Hôm nay bạn đã tập xong ít nhất một set nên không đổi sang lịch khác được.
              </p>
            ) : errorParam === "exercise-started" ? (
              <p className="border-b border-white/5 px-4 py-3 text-[13px] font-bold leading-5 text-[#FCA5A5]">
                Bài này hôm nay bạn đã log ít nhất một set nên không đổi sang bài khác được.
              </p>
            ) : null}

            {!selectedDay.isRestDay && selectedDay.exercises.length > 0 && selectedDay.dayOfWeek !== todayDayOfWeek ? (
              <form action={trainScheduleDayTodayAction} className="border-b border-white/5 p-3">
                <input type="hidden" name="dayOfWeek" value={selectedDay.dayOfWeek} />
                <PendingButton
                  className="min-h-[48px] w-full rounded-[16px] bg-[#C8F31D] px-4 text-[15px] font-black text-[#0A0B0D] active:scale-[0.99]"
                  pendingLabel="Đang chuyển..."
                >
                  Tập lịch {DAY_LABELS[selectedDay.dayOfWeek]} hôm nay
                </PendingButton>
                <p className="mt-1.5 text-center text-[12px] leading-4 text-[#8B919B]">Chỉ áp dụng hôm nay, lịch tuần không bị đổi.</p>
              </form>
            ) : null}

            {selectedDay.exercises.length > 0 ? (
              <div>
                {selectedDay.exercises.map((entry, exerciseIndex) => {
                  const classification = resolveExerciseClassification(entry.catalogItem);
                  const suggestions = suggestSwapOptionsForExercise({
                    currentCatalogItemId: entry.catalogItemId,
                    dayCatalogItemIds: selectedDayCatalogItemIds,
                    weekCatalogItemIds,
                    catalog: classifiedCatalog,
                  });

                  return (
                    <div key={entry.id} className="border-b border-white/5 px-4 py-3 last:border-b-0">
                      <div className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3">
                        <div className="grid h-[34px] w-[34px] place-items-center rounded-[13px] bg-[#203147] text-[13px] font-black text-[#BFDBFE]">
                          {exerciseIndex + 1}
                        </div>
                        <div className="min-w-0">
                          <b className="block truncate text-[15px] leading-tight text-[#F4F5F7]">{entry.catalogItem.name}</b>
                          <span className="mt-1 block truncate text-[12px] text-[#B6BBC4]">
                            {entry.catalogItem.muscleGroup || "Chưa có nhóm cơ"} · nghỉ 120 giây
                          </span>
                        </div>
                        <span className="shrink-0 rounded-full border border-[#C8F31D]/20 bg-[#C8F31D]/12 px-2.5 py-1.5 text-[12px] font-black text-[#D1FAE5]">
                          {getSetLabel(entry.sets)}
                        </span>
                      </div>

                      <div className="pl-[46px]">
                        <EquivalentExerciseSwap
                          workoutDayExerciseId={entry.id}
                          exerciseName={entry.catalogItem.name}
                          patternLabel={getMovementPatternLabel(classification.movementPattern)}
                          tierLabel={getExerciseTierLabel(classification.exerciseTier)}
                          suggestions={suggestions}
                          swapAction={swapScheduleExerciseAction}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-4 py-5">
                <p className="text-[14px] font-bold text-[#B6BBC4]">Buổi này chưa có bài tập.</p>
                <p className="mt-1 text-[13px] leading-5 text-[#B6BBC4]">Bấm thêm để chọn bài phù hợp cho ngày này.</p>
              </div>
            )}
          </section>
        ) : null}

        {selectedDay ? (
          <section id="chinh-buoi" className="scroll-mt-8 space-y-3 rounded-[22px] border border-[#1F2329] bg-[#14161A] p-4">
            <div>
              <h2 className="text-[18px] font-black text-[#F4F5F7]">Sửa buổi này</h2>
              <p className="mt-1 text-[13px] leading-5 text-[#B6BBC4]">Đổi tên buổi, bật ngày nghỉ hoặc thêm bài mới (chọn được số set và reps).</p>
            </div>

            <form action={updateWorkoutDayAction} className="space-y-3 rounded-[18px] border border-[#1F2329] bg-[#0A0B0D] p-3">
              <input type="hidden" name="dayOfWeek" value={selectedDay.dayOfWeek} />
              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#B6BBC4]">Tên buổi</span>
                <AppInput name="title" defaultValue={selectedDay.title} placeholder="Tên buổi tập" className="border-[#2A2F36] bg-[#14161A]" />
              </label>
              <label className="flex min-h-[48px] items-center gap-3 rounded-[16px] border border-[#1F2329] bg-[#14161A] px-3 text-[14px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="isRestDay" defaultChecked={selectedDay.isRestDay} className="h-5 w-5 accent-[#C8F31D]" />
                Đánh dấu là ngày nghỉ
              </label>
              <AppButton className="w-full" pendingLabel="Đang lưu...">
                Lưu buổi này
              </AppButton>
            </form>

            <form id="them-bai" action={addCatalogItemToDayAction} className="scroll-mt-8">
              <input type="hidden" name="dayOfWeek" value={selectedDay.dayOfWeek} />
              <CatalogPickerPanel
                items={catalogItems}
                existingIds={selectedDay.exercises.map((entry) => entry.catalogItemId)}
                title={`Thêm bài vào ${selectedDayTitle || "buổi này"}`}
                description="Chọn bài có hình để dễ nhớ và bấm dễ hơn."
                submitLabel="Thêm"
                emptyLabel="Không tìm thấy bài phù hợp để thêm cho buổi này."
              />
            </form>

            {selectedDay.exercises.length > 0 ? (
              <details className="rounded-[18px] border border-[#1F2329] bg-[#0A0B0D] p-3">
                <summary className="cursor-pointer list-none text-[14px] font-black text-[#DBEAFE] [&::-webkit-details-marker]:hidden">
                  Xóa hoặc đổi thứ tự bài
                </summary>
                <div className="mt-3 space-y-3">
                  {selectedDay.exercises.map((entry, exerciseIndex) => (
                    <div key={entry.id} className="space-y-3 rounded-[16px] border border-[#1F2329] bg-[#14161A] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[14px] font-black text-[#F4F5F7]">
                            {exerciseIndex + 1}. {entry.catalogItem.name}
                          </p>
                          <p className="mt-1 text-[12px] text-[#B6BBC4]">{entry.catalogItem.muscleGroup || "Chưa có nhóm cơ"}</p>
                        </div>
                        <form action={removeExerciseFromDayAction}>
                          <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                          <PendingButton
                            className="min-h-[40px] rounded-[14px] border border-[#7F1D1D] bg-[#3B0C0C] px-3 text-[13px] font-bold text-[#FCA5A5]"
                            pendingLabel="Đang xóa..."
                          >
                            Xóa
                          </PendingButton>
                        </form>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <form action={moveWorkoutDayExerciseAction}>
                          <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                          <input type="hidden" name="direction" value="up" />
                          <PendingButton
                            className="min-h-[42px] w-full rounded-[14px] border border-[#1F2329] bg-[#182433] text-[13px] font-bold text-[#B6BBC4]"
                            pendingLabel="Đang đưa lên..."
                          >
                            Đưa lên
                          </PendingButton>
                        </form>
                        <form action={moveWorkoutDayExerciseAction}>
                          <input type="hidden" name="workoutDayExerciseId" value={entry.id} />
                          <input type="hidden" name="direction" value="down" />
                          <PendingButton
                            className="min-h-[42px] w-full rounded-[14px] border border-[#1F2329] bg-[#182433] text-[13px] font-bold text-[#B6BBC4]"
                            pendingLabel="Đang đưa xuống..."
                          >
                            Đưa xuống
                          </PendingButton>
                        </form>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        ) : null}

      </div>
    </AppShell>
  );
}
