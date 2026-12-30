import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getEffectiveTrainingDay, getYesterdayOverride } from "@/lib/day-override";
import { resetTodayScheduleAction, trainScheduleDayTodayAction } from "@/lib/day-override-actions";
import { PendingButton } from "@/components/ui";
import { AppShell } from "@/components/app-shell";
import { ScheduleDayPanel, type ScheduleDayExerciseView } from "@/components/schedule-day-panel";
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

function getSetLabel(sets: { targetReps: number | null }[]) {
  const reps = sets.map((set) => set.targetReps).filter((value): value is number => value !== null);
  const repsLabel =
    reps.length === 0
      ? ""
      : Math.min(...reps) === Math.max(...reps)
        ? ` × ${reps[0]} lần`
        : ` × ${Math.min(...reps)}-${Math.max(...reps)} lần`;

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
  const selectedDayTitle = selectedDay ? getFriendlyWorkoutTitle(selectedDay.title) : "";
  const weekCatalogItemIds = new Set(workoutDays.flatMap((d) => d.exercises.map((e) => e.catalogItemId)));
  const selectedDayCatalogItemIds = new Set(selectedDay?.exercises.map((e) => e.catalogItemId) ?? []);
  const activeMode = rotationConfig?.mode ?? "STATIC";
  const isRotationActive = activeMode !== "STATIC" && userPlansCount > 0;

  const selectedDayExercises: ScheduleDayExerciseView[] = (selectedDay?.exercises ?? []).map((entry) => {
    const classification = resolveExerciseClassification(entry.catalogItem);
    const suggestions = suggestSwapOptionsForExercise({
      currentCatalogItemId: entry.catalogItemId,
      dayCatalogItemIds: selectedDayCatalogItemIds,
      weekCatalogItemIds,
      catalog: classifiedCatalog,
    });

    return {
      id: entry.id,
      catalogItemId: entry.catalogItemId,
      name: entry.catalogItem.name,
      muscleGroup: entry.catalogItem.muscleGroup,
      setLabel: getSetLabel(entry.sets),
      setCount: entry.sets.length,
      patternLabel: getMovementPatternLabel(classification.movementPattern),
      tierLabel: getExerciseTierLabel(classification.exerciseTier),
      suggestions,
    };
  });

  const errorMessage =
    errorParam === "started"
      ? "Hôm nay bạn đã tập xong ít nhất một set nên không đổi sang lịch khác được."
      : errorParam === "exercise-started"
        ? "Bài này hôm nay bạn đã log ít nhất một set nên không đổi sang bài khác được."
        : null;

  const overrideSummary = isOverride
    ? `Hôm nay (${DAY_LABELS[actualDayOfWeek]}) đang tập theo lịch ${DAY_LABELS[todayDayOfWeek]}.`
    : null;

  return (
    <AppShell>
      <div className="space-y-3.5">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-[24px] font-black leading-none tracking-[-0.03em] text-[#F4F5F7]">Lịch tập</h1>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/schedule/plans"
              className="flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50 active:scale-95"
            >
              {isRotationActive ? <span className="h-1.5 w-1.5 rounded-full bg-[#C8F31D]" /> : null}
              Xoay lịch
            </Link>
            <Link
              href="/schedule/templates"
              className="flex min-h-[34px] items-center rounded-full border border-[#C8F31D]/40 bg-[#C8F31D]/12 px-3 text-[12px] font-black text-[#C8F31D] transition active:scale-95"
            >
              Đổi mẫu
            </Link>
          </div>
        </header>

        {/* Week strip right at the top */}
        <div className="grid grid-cols-7 gap-1.5" role="navigation" aria-label="Chọn ngày trong tuần">
          {summary.weekDays.map((day) => {
            const isToday = day.dayOfWeek === actualDayOfWeek;
            const dotColor = day.isRestDay ? "bg-[#4B5563]" : day.isSelected ? "bg-[#0A0B0D]" : "bg-[#C8F31D]";

            return (
              <Link
                key={day.dayOfWeek}
                href={`/schedule?day=${day.dayOfWeek}`}
                className={`flex min-w-0 flex-col items-center justify-center rounded-[15px] border px-1 py-2 text-center transition active:scale-95 ${
                  day.isSelected
                    ? "border-[#C8F31D] bg-[#C8F31D] text-[#0A0B0D] shadow-[0_0_0_2px_rgba(200,243,29,0.2)]"
                    : day.isRestDay
                      ? "border-[#1D2026] bg-[#121418] text-[#6B7280]"
                      : "border-[#232730] bg-[#15181E] text-[#E5E7EB]"
                }`}
              >
                <span className="text-[12px] font-black leading-none">{day.shortName}</span>
                <span className={`mt-1.5 h-1.5 w-1.5 rounded-full ${dotColor}`} />
                <span
                  className={`mt-1 text-[9px] font-extrabold leading-none ${
                    isToday ? (day.isSelected ? "text-[#0A0B0D]/80" : "text-[#C8F31D]") : "opacity-0"
                  }`}
                >
                  Nay
                </span>
              </Link>
            );
          })}
        </div>

        {/* Slim rotation / template status bar */}
        {isRotationActive ? (
          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#1F2329] bg-[#12151A] px-3 py-2">
            <Link href="/schedule/plans" className="min-w-0 flex-1 truncate text-[12px] font-bold text-[#9CA3AF]">
              {formatIsoWeekLabel(currentWeekKey)} ·{" "}
              <span className="text-[#F4F5F7]">
                {profile?.appliedWorkoutTemplate?.name ?? `${userPlansCount} lịch xoay vòng`}
              </span>
            </Link>
            <form action={rerollCurrentWeekScheduleAction} className="shrink-0">
              <input type="hidden" name="returnTo" value={`/schedule?day=${selectedDayOfWeek}`} />
              <PendingButton
                className="rounded-full border border-[#C8F31D]/35 bg-[#1C2312] px-2.5 py-1 text-[11px] font-black text-[#C8F31D] active:scale-95"
                pendingLabel="Đang xáo..."
              >
                ↻ Xáo tuần
              </PendingButton>
            </form>
          </div>
        ) : null}

        {getFirstParam(params.applied) === "1" ? (
          <p className="rounded-[14px] border border-[#C8F31D]/40 bg-[#182B13] px-3.5 py-2.5 text-[13px] font-bold leading-5 text-[#D1FAE5]">
            Đã đổi mẫu{profile?.appliedWorkoutTemplate ? `: ${profile.appliedWorkoutTemplate.name}` : ""}. Lịch tuần đã được cập nhật.
          </p>
        ) : null}

        {getFirstParam(params.rerolled) === "1" ? (
          <p className="rounded-[14px] border border-[#C8F31D]/40 bg-[#182B13] px-3.5 py-2.5 text-[13px] font-bold leading-5 text-[#D1FAE5]">
            Đã xáo phương án mới cho tuần này (buổi đã tập dở hôm nay được giữ nguyên).
          </p>
        ) : null}

        {getFirstParam(params.swapped) === "1" ? (
          <p className="rounded-[14px] border border-[#C8F31D]/40 bg-[#182B13] px-3.5 py-2.5 text-[13px] font-bold leading-5 text-[#D1FAE5]">
            Đã đổi sang bài tập tương đương và cập nhật mức tạ gợi ý của bài mới.
          </p>
        ) : null}

        {selectedDay ? (
          <ScheduleDayPanel
            key={`${selectedDay.dayOfWeek}-${selectedDay.isRestDay}-${selectedDay.exercises.length}`}
            dayOfWeek={selectedDay.dayOfWeek}
            dayLabel={DAY_LABELS[selectedDay.dayOfWeek]}
            title={selectedDayTitle || DAY_LABELS[selectedDay.dayOfWeek]}
            rawTitle={selectedDay.title}
            isRestDay={selectedDay.isRestDay}
            isTodayEffective={selectedDay.dayOfWeek === todayDayOfWeek}
            overrideSummary={overrideSummary}
            yesterdayNote={
              yesterdayOverride && selectedDay.dayOfWeek === yesterdayOverride.sourceDayOfWeek ? yesterdayNote : null
            }
            errorMessage={errorMessage}
            exercises={selectedDayExercises}
            catalogItems={catalogItems}
            updateDayAction={updateWorkoutDayAction}
            addExerciseAction={addCatalogItemToDayAction}
            removeExerciseAction={removeExerciseFromDayAction}
            moveExerciseAction={moveWorkoutDayExerciseAction}
            swapExerciseAction={swapScheduleExerciseAction}
            trainTodayAction={trainScheduleDayTodayAction}
            resetOverrideAction={resetTodayScheduleAction}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
