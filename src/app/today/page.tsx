import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { dayLabel, getDateKeyInTimeZone, getWorkoutLogLookupWindow, todayLabel } from "@/lib/date";
import { getEffectiveTrainingDay } from "@/lib/day-override";
import { AppCard, EmptyState, PendingButton } from "@/components/ui";
import { AppShell } from "@/components/app-shell";
import { ExerciseMediaPreview } from "@/components/exercise-media-preview";
import { RestCountdownPill } from "@/components/rest-countdown-pill";
import { TodayExerciseAction } from "@/components/today-exercise-action";
import { TodayBusyButton } from "@/components/today-busy-button";
import { TodayExerciseReviewSheet, type TodayExerciseReview } from "@/components/today-exercise-review-sheet";
import { LiveExerciseRail, LiveWorkoutStatsTrigger, type ProgressExerciseItem } from "@/components/today-live-progress";
import { TodayLiveExercise, type LiveExercise, type LiveSetLog } from "@/components/today-live-exercise";
import { TodayRestScreen } from "@/components/today-rest-screen";
import { WorkoutRestTimer } from "@/components/workout-rest-timer";
import {
  completeTodayWorkoutExerciseAction,
  deferBusyTodayExerciseAction,
  extendTodayRestAction,
  finishWorkoutAction,
  skipTodayRestAction,
  saveTodayWorkoutSetAction,
  startTodayWorkoutExerciseAction,
} from "@/lib/workout-actions";
import { buildLastSetHint, getRestLockFromSearchParams, isRestLocked } from "@/lib/workout-rest";
import { GYM_FEE_BODY, GYM_FEE_TITLE, isGymFeeDueToday } from "@/lib/gym-fee";
import { getExerciseMedia } from "@/lib/exercise-media";
import { getCurrentExerciseRow, getSelectedSetToFill, getSetDisplayNumber, getSetEntryDefaults } from "@/lib/workout-today-flow";
import { formatWorkoutWeightKg } from "@/lib/workout-set-entry";
import { ensureAutoWeeklySchedule } from "@/lib/user-plans";

const TEXT = {
  done: "Xong",
  view: "Xem",
  active: "\u0110ang t\u1eadp",
  continue: "Ti\u1ebfp",
  notStarted: "Ch\u01b0a t\u1eadp",
  start: "T\u1eadp",
  noImage: "Ch\u01b0a c\u00f3 \u1ea3nh",
  image: "\u1ea2nh",
  today: "H\u00f4m nay",
  finish: "Ho\u00e0n th\u00e0nh",
  finishing: "\u0110ang ho\u00e0n th\u00e0nh...",
  progress: "ti\u1ebfn \u0111\u1ed9",
  resting: "\u0110ang ngh\u1ec9",
  completedExercise: "B\u00e0i \u0111\u00e3 xong",
  completedSets: "\u0110\u00e3 xong",
  nextExercise: "B\u00e0i ti\u1ebfp theo",
  noMuscleGroup: "Ch\u01b0a c\u00f3 nh\u00f3m c\u01a1",
  preparing: "\u0110ang chu\u1ea9n b\u1ecb",
  reviewExercise: "Xem l\u1ea1i b\u00e0i n\u00e0y",
  fallbackName: "b\u1ea1n",
  hello: "Xin ch\u00e0o",
  noScheduleTitle: "Ch\u01b0a c\u00f3 l\u1ecbch h\u00f4m nay",
  chooseSchedule: "M\u1edf l\u1ecbch t\u1eadp \u0111\u1ec3 ch\u1ecdn b\u00e0i cho h\u00f4m nay.",
  openSchedule: "M\u1edf l\u1ecbch t\u1eadp",
  restTitle: "H\u00f4m nay ngh\u1ec9",
  restDescription: "Ngh\u1ec9 ng\u01a1i v\u00e0 chu\u1ea9n b\u1ecb cho bu\u1ed5i t\u1eadp ti\u1ebfp theo.",
  noExerciseTitle: "Ch\u01b0a c\u00f3 b\u00e0i t\u1eadp",
  addExercise: "M\u1edf l\u1ecbch t\u1eadp \u0111\u1ec3 th\u00eam b\u00e0i cho h\u00f4m nay.",
  editSchedule: "Ch\u1ec9nh l\u1ecbch",
  todayExercises: "C\u00e1c b\u00e0i h\u00f4m nay",
  exerciseUnit: "b\u00e0i",
};

type SearchParams = {
  exercise?: string;
  review?: string;
  set?: string;
  rest?: string;
  restTitle?: string;
  restBody?: string;
  restDueAt?: string;
  busyReason?: string;
  busyIds?: string;
  busyNotice?: string;
};

type ExerciseRow = {
  workoutDayExerciseId: string;
  exerciseLogId: string | null;
  name: string;
  muscleGroup: string | null;
  imageUrl: string | null;
  animationUrl: string | null;
  note: string | null;
  currentWeightKg: number | null;
  setCount: number;
  targetReps: (number | null)[];
  completedSets: number;
  isStarted: boolean;
  isCompleted: boolean;
};

type ActiveExercise = NonNullable<Awaited<ReturnType<typeof getTodayPageData>>["activeExerciseWithHistory"]>;
type ActiveSet = ActiveExercise["setLogs"][number];
type RestLock = NonNullable<Awaited<ReturnType<typeof getTodayPageData>>["restLock"]>;

function getExerciseStatus(row: ExerciseRow) {
  if (row.isCompleted) {
    return { label: TEXT.done, className: "border-[#2A2F36] bg-[#14161A] text-[#8B919B]", cta: TEXT.view };
  }

  if (row.isStarted) {
    return { label: TEXT.active, className: "border-[#C8F31D]/50 bg-[#1B2208] text-[#C8F31D]", cta: TEXT.continue };
  }

  return { label: TEXT.notStarted, className: "border-[#2A2F36] bg-[#1B1E23] text-[#B6BBC4]", cta: TEXT.start };
}

function ExerciseMediaFrame({
  exercise,
  alt,
  variant = "row",
}: {
  exercise: { imageUrl?: string | null; animationUrl?: string | null };
  alt: string;
  variant?: "hero" | "row";
}) {
  const media = getExerciseMedia(exercise, "workout");

  if (variant === "hero") {
    return (
      <ExerciseMediaPreview
        media={media}
        alt={alt}
        width={720}
        height={420}
        imageClassName="h-full w-full object-cover"
        placeholderClassName="flex h-full w-full items-center justify-center rounded-[16px] bg-[#0A0B0D] text-[15px] font-bold text-[#8B919B]"
        placeholderLabel={TEXT.noImage}
        buttonClassName="block h-full w-full rounded-[16px] bg-black"
        sizes="(max-width: 480px) 100vw, 480px"
        priority
      />
    );
  }

  return (
    <ExerciseMediaPreview
      media={media}
      alt={alt}
      width={180}
      height={180}
      imageClassName="h-[92px] w-[92px] rounded-[16px] object-cover"
      placeholderClassName="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-[16px] bg-[#1B1E23] text-[12px] font-bold text-[#8B919B]"
      placeholderLabel={TEXT.image}
      buttonClassName="shrink-0 rounded-[16px]"
      sizes="92px"
    />
  );
}


function StartExerciseButton({ restLock, row, wide = false }: { restLock: RestLock | null; row: ExerciseRow; wide?: boolean }) {
  const status = getExerciseStatus(row);
  const className = `inline-flex min-h-[48px] items-center justify-center rounded-[14px] px-4 py-2 text-[15px] font-black transition active:scale-[0.98] ${
    row.isCompleted
      ? "border border-[#2A2F36] bg-[#14161A] text-[#F4F5F7]"
      : row.isStarted || wide
        ? "bg-[#C8F31D] text-[#0A0B0D]"
        : "border border-[#2A2F36] bg-[#1B1E23] text-[#F4F5F7]"
  } ${wide ? "w-full" : "w-[82px] shrink-0"}`;

  return (
    <TodayExerciseAction
      action={startTodayWorkoutExerciseAction}
      className={className}
      cta={status.cta}
      exerciseLogId={row.exerciseLogId}
      isCompleted={row.isCompleted}
      isStarted={row.isStarted}
      restDueAtMs={restLock?.dueAtMs ?? null}
      wide={wide}
      workoutDayExerciseId={row.workoutDayExerciseId}
    />
  );
}

function ProgressStrip({
  activeExerciseId,
  completedSets,
  exercises,
  hideFinishButton = false,
  restDueAtMs,
  restLock,
  totalSets,
  todayLogId,
}: {
  activeExerciseId: string | null;
  completedSets: number;
  exercises: ProgressExerciseItem[];
  hideFinishButton?: boolean;
  restDueAtMs: number | null;
  restLock: RestLock | null;
  totalSets: number;
  todayLogId: string | null;
}) {
  const allDone = !hideFinishButton && Boolean(todayLogId) && totalSets > 0 && completedSets === totalSets;

  return (
    <div className="space-y-2">
      {exercises.length > 0 ? (
        <LiveExerciseRail
          action={startTodayWorkoutExerciseAction}
          activeExerciseId={activeExerciseId}
          completedSets={completedSets}
          exercises={exercises}
          restDueAtMs={restDueAtMs}
          totalSets={totalSets}
        />
      ) : null}
      {restLock ? (
        <div className="flex items-center justify-between rounded-[14px] border border-[#1F2329] bg-[#14161A] px-3 py-2">
          <p className="text-[13px] font-black text-[#C8F31D]">{TEXT.resting}</p>
          <RestCountdownPill dueAtMs={restLock.dueAtMs} />
        </div>
      ) : allDone ? (
        <form action={finishWorkoutAction}>
          <input type="hidden" name="workoutLogId" value={todayLogId ?? ""} />
          <PendingButton
            className="min-h-[50px] w-full rounded-[16px] bg-[#C8F31D] px-5 py-2 text-[16px] font-black text-[#0A0B0D] active:scale-[0.98]"
            pendingLabel={TEXT.finishing}
          >
            {TEXT.finish}
          </PendingButton>
        </form>
      ) : null}
    </div>
  );
}

function toLiveSetLog(setLog: LiveSetLog): LiveSetLog {
  return {
    id: setLog.id,
    setIndex: setLog.setIndex,
    targetReps: setLog.targetReps,
    targetWeightKg: setLog.targetWeightKg,
    actualReps: setLog.actualReps,
    actualWeightKg: setLog.actualWeightKg,
    isCompleted: setLog.isCompleted,
  };
}

function CurrentExerciseCard({
  busyIds,
  busyNotice,
  busyReason,
  canDeferBusy,
  row,
  exercise,
  nextExercise,
  restEnabled,
  restLock,
  reviewDefaultOpen,
  reviewExercise,
  rows,
  selectedSet,
  setDefaults,
}: {
  busyIds?: string;
  busyNotice?: string;
  busyReason?: string | null;
  canDeferBusy: boolean;
  row: ExerciseRow;
  nextExercise: LiveExercise | null;
  restEnabled: boolean;
  exercise: ActiveExercise | null;
  restLock: RestLock | null;
  reviewDefaultOpen: boolean;
  reviewExercise: TodayExerciseReview | null;
  rows: ExerciseRow[];
  selectedSet: ActiveSet | null;
  setDefaults: { weightKg: number | null; reps: number | null };
}) {
  const canSubmitSet = Boolean(exercise?.startedAt && selectedSet && !row.isCompleted);
  const activeOrderNumber = Math.max(1, rows.findIndex((item) => item.workoutDayExerciseId === row.workoutDayExerciseId) + 1);
  const validReps = row.targetReps.filter((value): value is number => typeof value === "number" && value > 0);
  const repsSummary =
    validReps.length > 0
      ? Math.min(...validReps) === Math.max(...validReps)
        ? `${validReps[0]} lần`
        : `${Math.min(...validReps)}-${Math.max(...validReps)} lần`
      : null;

  if (canSubmitSet && selectedSet && exercise) {
    return (
      <TodayLiveExercise
        key={`${exercise.id}-${selectedSet.id}-${row.completedSets}`}
        busyAction={deferBusyTodayExerciseAction}
        busyIds={busyIds}
        busyReason={busyReason}
        canDeferBusy={canDeferBusy}
        completeAction={completeTodayWorkoutExerciseAction}
        exercises={[
          {
            id: exercise.id,
            orderNumber: activeOrderNumber,
            name: row.name,
            muscleGroup: row.muscleGroup,
            imageUrl: row.imageUrl,
            animationUrl: row.animationUrl,
            note: row.note,
            setLogs: exercise.setLogs.map(toLiveSetLog),
            previousFinalSet:
              typeof selectedSet.lastActualReps === "number" || typeof selectedSet.lastActualWeightKg === "number"
                ? { actualWeightKg: selectedSet.lastActualWeightKg ?? null, actualReps: selectedSet.lastActualReps ?? null }
                : null,
          },
          ...(nextExercise ? [nextExercise] : []),
        ]}
        initialSelectedSetId={selectedSet.id}
        restEnabled={restEnabled}
        saveAction={saveTodayWorkoutSetAction}
        serverRestDueAtMs={restLock?.dueAtMs ?? null}
        totalExercises={rows.length}
        workoutDayExerciseId={row.workoutDayExerciseId}
      />
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#1F2329] bg-[#131519]">
      <div className="shrink-0 p-2 pb-0">
        <div className="relative h-[clamp(160px,26svh,210px)] overflow-hidden rounded-[16px] border border-[#232832] bg-black [@media(min-height:760px)]:h-[clamp(200px,31svh,265px)] [@media(min-height:860px)]:h-[clamp(240px,34svh,320px)]">
          <ExerciseMediaFrame exercise={row} alt={row.name} variant="hero" />
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-2.5 py-1 backdrop-blur-md">
            <span className={`h-1.5 w-1.5 rounded-full ${row.isCompleted ? "bg-[#9CA3AF]" : "bg-[#C8F31D]"}`} />
            <span className="text-[11px] font-extrabold text-[#F9FAFB]">
              Bài {activeOrderNumber}/{rows.length} · {row.isCompleted ? TEXT.completedExercise : row.isStarted ? TEXT.active : TEXT.nextExercise}
            </span>
          </div>
          {canDeferBusy ? (
            <div className="absolute right-2.5 top-2.5">
              <TodayBusyButton
                action={deferBusyTodayExerciseAction}
                exerciseLogId={row.exerciseLogId}
                workoutDayExerciseId={row.workoutDayExerciseId}
                busyIds={busyIds}
                className="inline-flex min-h-[30px] shrink-0 items-center justify-center rounded-full border border-[#F59E0B]/45 bg-[#2A1F08]/85 px-2.5 text-[11px] font-black text-[#FDE68A] backdrop-blur-md active:scale-[0.97]"
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 pb-2 pt-2.5">
        <div className="min-w-0">
          <h2 className="break-words text-[20px] font-black leading-[1.1] text-[#F9FAFB]">{row.name}</h2>
          <p className="mt-0.5 break-words text-[13px] font-semibold leading-4 text-[#9CA3AF]">
            {row.muscleGroup || TEXT.noMuscleGroup}
            {row.setCount > 0 ? ` · ${row.setCount} set${repsSummary ? ` × ${repsSummary}` : ""}` : ""}
          </p>
        </div>
        {busyReason ? (
          <p className="rounded-[12px] border border-[#F59E0B]/35 bg-[#2A1F08]/80 px-2.5 py-1.5 text-[11px] font-bold leading-4 text-[#FDE68A]">
            {busyReason}
          </p>
        ) : busyNotice === "last" ? (
          <p className="rounded-[12px] border border-[#2A2F36] bg-[#0A0B0D] px-2.5 py-1.5 text-[11px] font-bold leading-4 text-[#B6BBC4]">
            Đây là bài chưa tập cuối cùng của buổi hôm nay.
          </p>
        ) : null}

        <div className="mt-auto pb-2 pt-2">
          {row.isCompleted && reviewExercise ? (
            <TodayExerciseReviewSheet
              key={`${reviewExercise.id}-${reviewDefaultOpen ? "open" : "closed"}`}
              defaultOpen={reviewDefaultOpen}
              exercise={reviewExercise}
              triggerClassName="flex min-h-[52px] w-full items-center justify-center rounded-[16px] border border-[#2A2F36] bg-[#0A0B0D] px-4 py-2.5 text-[16px] font-black text-[#F9FAFB]"
              triggerLabel={TEXT.reviewExercise}
            />
          ) : (
            <StartExerciseButton row={row} restLock={restLock} wide />
          )}
        </div>
      </div>
    </section>
  );
}

type ExerciseIdentity = { id: string; catalogItemId: string | null; exerciseName: string };

async function findPreviousFinalSet(userId: string, exercise: ExerciseIdentity) {
  const previousExerciseLog = await prisma.workoutExerciseLog.findFirst({
    where: {
      id: { not: exercise.id },
      workoutLog: { userId },
      ...(exercise.catalogItemId ? { catalogItemId: exercise.catalogItemId } : { exerciseName: exercise.exerciseName }),
      setLogs: { some: { OR: [{ actualReps: { not: null } }, { actualWeightKg: { not: null } }] } },
    },
    orderBy: [{ workoutLog: { workoutDate: "desc" } }, { updatedAt: "desc" }],
    select: {
      setLogs: {
        where: { OR: [{ actualReps: { not: null } }, { actualWeightKg: { not: null } }] },
        orderBy: { setIndex: "desc" },
        select: { actualReps: true, actualWeightKg: true },
        take: 1,
      },
    },
  });

  return previousExerciseLog?.setLogs[0] ?? null;
}

function getRestContinueUrl(exerciseLogId: string | null, setLogId: string | null) {
  if (!exerciseLogId) {
    return "/today";
  }

  const params = new URLSearchParams({ exercise: exerciseLogId });
  if (setLogId) {
    params.set("set", setLogId);
  }

  return `/today?${params.toString()}`;
}

function getRestNextDetail(
  row: ExerciseRow,
  exercise: ActiveExercise | null,
  selectedSet: ActiveSet | null,
  setDefaults: { weightKg: number | null; reps: number | null },
) {
  if (row.isCompleted) {
    return `${row.completedSets}/${row.setCount} set`;
  }

  const setNumber =
    selectedSet && exercise ? getSetDisplayNumber(exercise.setLogs, selectedSet) : Math.min(row.completedSets + 1, row.setCount || 1);
  const parts = [`Set ${setNumber}`];
  if (typeof setDefaults.weightKg === "number") {
    parts.push(`${formatWorkoutWeightKg(setDefaults.weightKg)} kg`);
  }
  if (typeof setDefaults.reps === "number" && setDefaults.reps > 0) {
    parts.push(`${setDefaults.reps} l\u1ea7n`);
  }

  return parts.join(" \u00b7 ");
}

async function getTodayPageData(params: SearchParams) {
  const user = await requireUser();
  const profile = user.gymProfile ?? (await prisma.gymProfile.findUnique({ where: { userId: user.id } }));
  const timezone = profile?.timezone || "Asia/Bangkok";
  const today = new Date();
  const nowMs = today.getTime();
  await ensureAutoWeeklySchedule(user.id, today, timezone);
  const { actualDayOfWeek, dayOfWeek: todayDayOfWeek, isOverride } = await getEffectiveTrainingDay(user.id, today, timezone);
  const todayKey = getDateKeyInTimeZone(today, timezone);

  // When the URL names the exercise, look up its history alongside the main queries
  // instead of waiting for them to finish first.
  const earlyPreviousFinalSet = params.exercise
    ? prisma.workoutExerciseLog
        .findFirst({
          where: { id: params.exercise, workoutLog: { userId: user.id } },
          select: { id: true, catalogItemId: true, exerciseName: true },
        })
        .then((exercise) => (exercise ? findPreviousFinalSet(user.id, exercise) : null))
    : null;

  const [workoutDay, workoutLogs, activeRestReminder] = await Promise.all([
    prisma.workoutDay.findUnique({
      where: { userId_dayOfWeek: { userId: user.id, dayOfWeek: todayDayOfWeek } },
      select: {
        id: true,
        title: true,
        isRestDay: true,
        exercises: {
          orderBy: { orderIndex: "asc" },
          select: {
            id: true,
            catalogItemId: true,
            catalogItem: {
              select: {
                name: true,
                muscleGroup: true,
                imageUrl: true,
                animationUrl: true,
                note: true,
                defaultWeightKg: true,
              },
            },
            sets: { orderBy: { setIndex: "asc" }, select: { targetReps: true } },
          },
        },
      },
    }),
    prisma.workoutLog.findMany({
      where: { userId: user.id, workoutDate: getWorkoutLogLookupWindow(today, timezone) },
      select: {
        id: true,
        workoutDate: true,
        exerciseLogs: {
          orderBy: { orderIndex: "asc" },
          select: {
            id: true,
            catalogItemId: true,
            exerciseName: true,
            muscleGroup: true,
            imageUrl: true,
            animationUrl: true,
            orderIndex: true,
            startedAt: true,
            isCompleted: true,
            setLogs: {
              orderBy: { setIndex: "asc" },
              select: {
                id: true,
                setIndex: true,
                targetReps: true,
                targetWeightKg: true,
                actualReps: true,
                actualWeightKg: true,
                note: true,
                isCompleted: true,
              },
            },
          },
        },
      },
      orderBy: { startedAt: "desc" },
    }),
    prisma.workoutRestReminder.findFirst({
      where: {
        userId: user.id,
        sentAt: null,
        dueAt: { gt: new Date(nowMs) },
      },
      orderBy: { dueAt: "desc" },
      select: {
        dueAt: true,
        title: true,
        body: true,
      },
    }),
  ]);

  const todayLog = workoutLogs.find((log) => getDateKeyInTimeZone(log.workoutDate, timezone) === todayKey) ?? null;
  const displayName = profile?.displayName || user.name || TEXT.fallbackName;
  const pageTitle = isOverride
    ? `${dayLabel(actualDayOfWeek)} - Tập theo lịch ${dayLabel(todayDayOfWeek)}: ${workoutDay?.title || dayLabel(todayDayOfWeek)}`
    : todayLabel(todayDayOfWeek, workoutDay?.title || dayLabel(todayDayOfWeek));
  const isRestDay = Boolean(workoutDay?.isRestDay);

  const rows: ExerciseRow[] = (() => {
    const dayExercises = workoutDay?.exercises ?? [];
    if (!todayLog || todayLog.exerciseLogs.length === 0) {
      return dayExercises.map((entry) => ({
        workoutDayExerciseId: entry.id,
        exerciseLogId: null,
        name: entry.catalogItem.name,
        muscleGroup: entry.catalogItem.muscleGroup,
        imageUrl: entry.catalogItem.imageUrl,
        animationUrl: entry.catalogItem.animationUrl,
        note: entry.catalogItem.note,
        currentWeightKg: entry.catalogItem.defaultWeightKg,
        setCount: entry.sets.length,
        targetReps: entry.sets.map((setItem) => setItem.targetReps),
        completedSets: 0,
        isStarted: false,
        isCompleted: false,
      }));
    }

    const unusedDayExercises = [...dayExercises];
    const logRows: ExerciseRow[] = todayLog.exerciseLogs.map((exerciseLog) => {
      const matchIdx = unusedDayExercises.findIndex((entry) => entry.catalogItemId === exerciseLog.catalogItemId);
      const matchedDayExercise = matchIdx >= 0 ? unusedDayExercises.splice(matchIdx, 1)[0] : null;
      const completedSets = exerciseLog.setLogs.filter((setLog) => setLog.isCompleted).length;
      const setCount = exerciseLog.setLogs.length;
      const targetReps = exerciseLog.setLogs.map((setItem) => setItem.targetReps);
      const isStarted = Boolean(exerciseLog.startedAt || completedSets > 0);
      const isCompleted = setCount > 0 && completedSets === setCount;

      return {
        workoutDayExerciseId: matchedDayExercise?.id ?? exerciseLog.id,
        exerciseLogId: exerciseLog.id,
        name: matchedDayExercise?.catalogItem.name ?? exerciseLog.exerciseName,
        muscleGroup: matchedDayExercise?.catalogItem.muscleGroup ?? exerciseLog.muscleGroup,
        imageUrl: matchedDayExercise?.catalogItem.imageUrl ?? exerciseLog.imageUrl,
        animationUrl: matchedDayExercise?.catalogItem.animationUrl ?? exerciseLog.animationUrl,
        note: matchedDayExercise?.catalogItem.note ?? null,
        currentWeightKg: matchedDayExercise?.catalogItem.defaultWeightKg ?? null,
        setCount,
        targetReps,
        completedSets,
        isStarted,
        isCompleted,
      };
    });

    for (const remainingEntry of unusedDayExercises) {
      logRows.push({
        workoutDayExerciseId: remainingEntry.id,
        exerciseLogId: null,
        name: remainingEntry.catalogItem.name,
        muscleGroup: remainingEntry.catalogItem.muscleGroup,
        imageUrl: remainingEntry.catalogItem.imageUrl,
        animationUrl: remainingEntry.catalogItem.animationUrl,
        note: remainingEntry.catalogItem.note,
        currentWeightKg: remainingEntry.catalogItem.defaultWeightKg,
        setCount: remainingEntry.sets.length,
        targetReps: remainingEntry.sets.map((setItem) => setItem.targetReps),
        completedSets: 0,
        isStarted: false,
        isCompleted: false,
      });
    }

    return logRows;
  })();

  const totalSets = rows.reduce((sum, row) => sum + row.setCount, 0);
  const completedSets = rows.reduce((sum, row) => sum + row.completedSets, 0);
  const completedExercises = rows.filter((row) => row.isCompleted).length;
  const unfinishedCount = rows.length - completedExercises;
  const activeRow = getCurrentExerciseRow(rows, params.exercise);
  const canDeferBusy = Boolean(activeRow && !activeRow.isCompleted && unfinishedCount > 1);
  const activeExerciseId = params.exercise ?? activeRow?.exerciseLogId ?? null;
  const activeExercise = activeExerciseId ? todayLog?.exerciseLogs.find((exercise) => exercise.id === activeExerciseId) ?? null : null;
  // The exercise that follows the active one, loaded up front so finishing the current one can show it at once.
  const nextExerciseLog = activeExercise
    ? (todayLog?.exerciseLogs
        .filter((log) => log.orderIndex > activeExercise.orderIndex && !log.isCompleted)
        .sort((a, b) => a.orderIndex - b.orderIndex)[0] ?? null)
    : null;
  const nextPreviousFinalSetPromise = nextExerciseLog ? findPreviousFinalSet(user.id, nextExerciseLog) : null;
  const previousFinalSet = earlyPreviousFinalSet
    ? await earlyPreviousFinalSet
    : activeExercise
      ? await findPreviousFinalSet(user.id, activeExercise)
      : null;
  const nextPreviousFinalSet = nextPreviousFinalSetPromise ? await nextPreviousFinalSetPromise : null;
  const nextLiveExercise: LiveExercise | null = nextExerciseLog
    ? {
        id: nextExerciseLog.id,
        orderNumber: rows.findIndex((item) => item.exerciseLogId === nextExerciseLog.id) + 1 || undefined,
        name: nextExerciseLog.exerciseName,
        muscleGroup: nextExerciseLog.muscleGroup,
        imageUrl: nextExerciseLog.imageUrl,
        animationUrl: nextExerciseLog.animationUrl,
        note: rows.find((item) => item.exerciseLogId === nextExerciseLog.id)?.note ?? null,
        setLogs: nextExerciseLog.setLogs.map(toLiveSetLog),
        previousFinalSet: nextPreviousFinalSet,
      }
    : null;

  const activeExerciseWithHistory = activeExercise
    ? {
        ...activeExercise,
        setLogs: activeExercise.setLogs.map((setLog) => ({
          ...setLog,
          lastHint: buildLastSetHint(previousFinalSet),
          lastActualReps: previousFinalSet?.actualReps ?? null,
          lastActualWeightKg: previousFinalSet?.actualWeightKg ?? null,
        })),
      }
    : null;

  const urlRestLock = getRestLockFromSearchParams(params, nowMs);
  const dbRestLock =
    activeRestReminder && isRestLocked(activeRestReminder.dueAt.getTime(), nowMs)
      ? {
          dueAtMs: activeRestReminder.dueAt.getTime(),
          restSeconds: Math.ceil((activeRestReminder.dueAt.getTime() - nowMs) / 1000),
          title: activeRestReminder.title,
          body: activeRestReminder.body,
        }
      : null;
  const activeRestLock = dbRestLock && (!urlRestLock || dbRestLock.dueAtMs >= urlRestLock.dueAtMs) ? dbRestLock : urlRestLock;
  const restLock = user.restTimerEnabled ? activeRestLock : null;
  const selectedSet = activeExerciseWithHistory ? getSelectedSetToFill(activeExerciseWithHistory.setLogs, params.set) : null;
  const setDefaults = selectedSet ? getSetEntryDefaults(selectedSet, activeExerciseWithHistory?.setLogs ?? [], previousFinalSet) : { weightKg: null, reps: null };
  const reviewExercise: TodayExerciseReview | null = activeExerciseWithHistory
    ? {
        id: activeExerciseWithHistory.id,
        name: activeExerciseWithHistory.exerciseName,
        muscleGroup: activeExerciseWithHistory.muscleGroup,
        imageUrl: activeExerciseWithHistory.imageUrl,
        animationUrl: activeExerciseWithHistory.animationUrl,
        completedSets: activeExerciseWithHistory.setLogs.filter((setLog) => setLog.isCompleted).length,
        setCount: activeExerciseWithHistory.setLogs.length,
        setLogs: activeExerciseWithHistory.setLogs.map((setLog, index) => ({
          id: setLog.id,
          setNumber: index + 1,
          targetReps: setLog.targetReps,
          targetWeightKg: setLog.targetWeightKg,
          actualReps: setLog.actualReps,
          actualWeightKg: setLog.actualWeightKg,
          note: setLog.note,
          isCompleted: setLog.isCompleted,
        })),
      }
    : null;

  const gymFeeDue = Boolean(
    profile?.membershipStartDate && isGymFeeDueToday(profile.membershipStartDate.toISOString().slice(0, 10), todayKey),
  );

  // Compute completion summary (total volume & new PRs) when all sets today are completed
  const allDone = Boolean(todayLog?.id) && totalSets > 0 && completedSets === totalSets;
  let completionSummary: {
    totalVolumeKg: number;
    newPrs: { name: string; previousKg: number; newKg: number; deltaKg: number }[];
  } | null = null;

  if (allDone && todayLog) {
    let totalVolumeKg = 0;
    const todayMaxByExercise: { catalogItemId: string | null; name: string; maxKg: number }[] = [];

    for (const ex of todayLog.exerciseLogs) {
      let maxKg = 0;
      for (const s of ex.setLogs) {
        const w = s.actualWeightKg ?? s.targetWeightKg ?? 0;
        const r = s.actualReps ?? s.targetReps ?? 0;
        if (w > maxKg) maxKg = w;
        if (w > 0 && r > 0) totalVolumeKg += w * r;
      }
      if (maxKg > 0) {
        todayMaxByExercise.push({ catalogItemId: ex.catalogItemId, name: ex.exerciseName, maxKg });
      }
    }

    const catalogIds = todayMaxByExercise.map((e) => e.catalogItemId).filter((id): id is string => Boolean(id));
    const priorLogs =
      catalogIds.length > 0
        ? await prisma.workoutExerciseLog.findMany({
            where: {
              workoutLogId: { not: todayLog.id },
              workoutLog: { userId: user.id },
              catalogItemId: { in: catalogIds },
            },
            select: {
              catalogItemId: true,
              setLogs: { select: { actualWeightKg: true } },
            },
          })
        : [];

    const prevMaxByCatalogId = new Map<string, number>();
    for (const log of priorLogs) {
      if (!log.catalogItemId) continue;
      for (const s of log.setLogs) {
        if (typeof s.actualWeightKg === "number" && s.actualWeightKg > 0) {
          const cur = prevMaxByCatalogId.get(log.catalogItemId) ?? 0;
          if (s.actualWeightKg > cur) prevMaxByCatalogId.set(log.catalogItemId, s.actualWeightKg);
        }
      }
    }

    const newPrs = todayMaxByExercise
      .filter((item) => {
        if (!item.catalogItemId) return false;
        const prev = prevMaxByCatalogId.get(item.catalogItemId);
        return typeof prev === "number" && prev > 0 && item.maxKg > prev;
      })
      .map((item) => {
        const prev = prevMaxByCatalogId.get(item.catalogItemId!) ?? 0;
        return {
          name: item.name,
          previousKg: prev,
          newKg: item.maxKg,
          deltaKg: Number((item.maxKg - prev).toFixed(1)),
        };
      })
      .slice(0, 4);

    completionSummary = {
      totalVolumeKg: Math.round(totalVolumeKg),
      newPrs,
    };
  }

  return {
    activeExerciseWithHistory,
    activeRow,
    allDone,
    canDeferBusy,
    completedExercises,
    completedSets,
    completionSummary,
    displayName,
    gymFeeDue,
    isRestDay,
    pageTitle,
    rows,
    nextLiveExercise,
    restEnabled: user.restTimerEnabled,
    restLock,
    reviewExercise,
    selectedSet,
    setDefaults,
    todayLogId: todayLog?.id ?? null,
    totalSets,
    workoutDay,
  };
}

export default async function TodayPage({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const params = (await searchParams) ?? {};
  const {
    activeExerciseWithHistory,
    activeRow,
    allDone,
    canDeferBusy,
    completedExercises,
    completedSets,
    completionSummary,
    gymFeeDue,
    isRestDay,
    pageTitle,
    rows,
    nextLiveExercise,
    restEnabled,
    restLock,
    reviewExercise,
    selectedSet,
    setDefaults,
    todayLogId,
    totalSets,
    workoutDay,
  } = await getTodayPageData(params);

  const showCompletionSummary = Boolean(allDone && completionSummary && !params.exercise);

  const progressExercises: ProgressExerciseItem[] = rows.map((row) => ({
    id: row.exerciseLogId ?? row.workoutDayExerciseId,
    workoutDayExerciseId: row.workoutDayExerciseId,
    exerciseLogId: row.exerciseLogId,
    name: row.name,
    completedSets: row.completedSets,
    setCount: row.setCount,
    isStarted: row.isStarted,
    isCompleted: row.isCompleted,
  }));
  const activeProgressExerciseId = activeRow ? (activeRow.exerciseLogId ?? activeRow.workoutDayExerciseId) : null;

  return (
    <AppShell todayFit>
      <div className="shrink-0 space-y-2">
        <div className="flex min-w-0 items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold leading-4 text-[#8B919B]">{pageTitle}</p>
            <h1 className="text-[20px] font-black leading-[1.15] text-[#F4F5F7]">{TEXT.today}</h1>
          </div>
          {rows.length > 0 ? (
            <LiveWorkoutStatsTrigger
              action={startTodayWorkoutExerciseAction}
              completedExercises={completedExercises}
              totalExercises={rows.length}
              completedSets={completedSets}
              totalSets={totalSets}
              restDueAtMs={restLock?.dueAtMs ?? null}
              rows={rows}
            />
          ) : null}
        </div>

        <ProgressStrip
          activeExerciseId={activeProgressExerciseId}
          completedSets={completedSets}
          exercises={progressExercises}
          hideFinishButton={showCompletionSummary}
          restDueAtMs={restLock?.dueAtMs ?? null}
          restLock={activeRow ? null : restLock}
          totalSets={totalSets}
          todayLogId={todayLogId}
        />
      </div>

      {gymFeeDue ? (
        <div className="shrink-0 rounded-[14px] border border-[#C8F31D]/40 bg-[#C8F31D]/10 px-3 py-2">
          <p className="text-[14px] font-black text-[#C8F31D]">{GYM_FEE_TITLE}</p>
          <p className="text-[13px] text-[#D1D5DB]">{GYM_FEE_BODY}</p>
        </div>
      ) : null}

      {!workoutDay ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <EmptyState
            title={TEXT.noScheduleTitle}
            description={TEXT.chooseSchedule}
            actionHref="/schedule"
            actionLabel={TEXT.openSchedule}
          />
        </div>
      ) : isRestDay ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <EmptyState title={TEXT.restTitle} description={TEXT.restDescription} />
        </div>
      ) : rows.length === 0 ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <EmptyState title={TEXT.noExerciseTitle} description={TEXT.addExercise} actionHref="/schedule" actionLabel={TEXT.editSchedule} />
        </div>
      ) : (
        <>
          {activeRow && restLock ? (
            <TodayRestScreen
              key={restLock.dueAtMs}
              continueUrl={getRestContinueUrl(activeExerciseWithHistory?.id ?? null, selectedSet?.id ?? null)}
              detail={getRestNextDetail(activeRow, activeExerciseWithHistory, selectedSet, setDefaults)}
              dueAtMs={restLock.dueAtMs}
              extendAction={extendTodayRestAction}
              skipAction={skipTodayRestAction}
              title={activeRow.isCompleted ? TEXT.completedExercise : activeRow.name}
              totalSeconds={restLock.restSeconds}
            />
          ) : null}

          {showCompletionSummary && completionSummary && todayLogId ? (
            <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-4">
              <section className="space-y-3 rounded-[24px] border border-[#C8F31D]/40 bg-gradient-to-b from-[#1D2B0B] via-[#131811] to-[#131519] p-5 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#C8F31D] text-[26px] shadow-[0_0_24px_rgba(200,243,29,0.35)]">
                  🏆
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C8F31D]">Xong hết bài hôm nay!</p>
                  <h2 className="mt-1 text-[21px] font-black leading-tight text-[#F9FAFB]">{workoutDay.title || pageTitle}</h2>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-[14px] border border-white/5 bg-black/35 p-2.5">
                    <p className="text-[18px] font-black tabular-nums text-[#C8F31D]">
                      {completedExercises}/{rows.length}
                    </p>
                    <p className="text-[10px] font-bold text-[#9CA3AF]">Bài tập</p>
                  </div>
                  <div className="rounded-[14px] border border-white/5 bg-black/35 p-2.5">
                    <p className="text-[18px] font-black tabular-nums text-[#F9FAFB]">{completedSets}</p>
                    <p className="text-[10px] font-bold text-[#9CA3AF]">Tổng set</p>
                  </div>
                  <div className="rounded-[14px] border border-white/5 bg-black/35 p-2.5">
                    <p className="text-[18px] font-black tabular-nums text-[#F9FAFB]">
                      {completionSummary.totalVolumeKg.toLocaleString("vi-VN")}
                    </p>
                    <p className="text-[10px] font-bold text-[#9CA3AF]">Volume (kg)</p>
                  </div>
                </div>
              </section>

              {completionSummary.newPrs.length > 0 ? (
                <section className="space-y-2 rounded-[20px] border border-[#1F2329] bg-[#131519] p-3.5">
                  <h3 className="text-[13px] font-black text-[#F9FAFB]">
                    🔥 Kỷ lục mới hôm nay ({completionSummary.newPrs.length} bài)
                  </h3>
                  <div className="space-y-2">
                    {completionSummary.newPrs.map((pr) => (
                      <div
                        key={pr.name}
                        className="flex items-center justify-between gap-2 rounded-[14px] border border-[#C8F31D]/30 bg-[#17210D] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-black text-[#F9FAFB]">{pr.name}</p>
                          <p className="text-[11px] font-semibold text-[#9CA3AF]">
                            Trước đó: {formatWorkoutWeightKg(pr.previousKg)} kg
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[14px] font-black tabular-nums text-[#C8F31D]">
                            {formatWorkoutWeightKg(pr.newKg)} kg
                          </p>
                          <p className="text-[10px] font-black text-[#D9F99D]">+{formatWorkoutWeightKg(pr.deltaKg)} kg PR</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              <form action={finishWorkoutAction} className="mt-auto">
                <input type="hidden" name="workoutLogId" value={todayLogId} />
                <PendingButton
                  className="min-h-[54px] w-full rounded-[16px] bg-[#C8F31D] px-5 py-2.5 text-[16px] font-black text-[#0A0B0D] active:scale-[0.98]"
                  pendingLabel={TEXT.finishing}
                >
                  ✓ {TEXT.finish} buổi tập
                </PendingButton>
              </form>
            </div>
          ) : activeRow ? (
            <CurrentExerciseCard
              busyIds={params.busyIds}
              busyNotice={params.busyNotice}
              busyReason={params.busyReason}
              canDeferBusy={canDeferBusy}
              row={activeRow}
              exercise={activeExerciseWithHistory}
              nextExercise={nextLiveExercise}
              restEnabled={restEnabled}
              restLock={restLock}
              reviewDefaultOpen={params.review === "1"}
              reviewExercise={reviewExercise}
              rows={rows}
              selectedSet={selectedSet}
              setDefaults={setDefaults}
            />
          ) : null}

          <WorkoutRestTimer
            dueAtMs={restLock?.dueAtMs ?? null}
            restSeconds={restLock?.restSeconds ?? null}
            showPrompt={false}
          />
        </>
      )}
    </AppShell>
  );
}
