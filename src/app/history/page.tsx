import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  formatWorkoutDate,
  getDateKeyInTimeZone,
  getIsoWeekKeyFromDateKey,
  getPreviousIsoWeekKey,
} from "@/lib/date";
import { AppShell } from "@/components/app-shell";
import {
  HistoryProgressView,
  type ProgressPrItem,
  type ProgressSessionSummary,
} from "@/components/history-progress-view";

function formatShortDate(dateKey: string) {
  const [, month, day] = dateKey.split("-");
  return `${day}/${month}`;
}

function getMondayFirstOffset(year: number, month: number) {
  // JS Date.UTC(year, month - 1, 1).getUTCDay(): 0 = Sun, 1 = Mon ... 6 = Sat
  const dow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return (dow + 6) % 7;
}

export default async function HistoryPage() {
  const user = await requireUser();
  const [profile, logs, trainingDaysCount] = await Promise.all([
    user.gymProfile
      ? Promise.resolve(user.gymProfile)
      : prisma.gymProfile.findUnique({ where: { userId: user.id } }),
    prisma.workoutLog.findMany({
      where: { userId: user.id },
      include: {
        exerciseLogs: {
          orderBy: { orderIndex: "asc" },
          include: { setLogs: { orderBy: { setIndex: "asc" } } },
        },
      },
      orderBy: { workoutDate: "desc" },
      take: 120,
    }),
    prisma.workoutDay.count({
      where: { userId: user.id, isRestDay: false },
    }),
  ]);

  const timezone = profile?.timezone || "Asia/Bangkok";
  const now = new Date();
  const todayKey = getDateKeyInTimeZone(now, timezone);
  const [yearStr, monthStr, dayStr] = todayKey.split("-");
  const yearNumber = Number(yearStr);
  const monthNumber = Number(monthStr);
  const todayDayOfMonth = Number(dayStr);
  const daysInMonth = new Date(Date.UTC(yearNumber, monthNumber, 0)).getUTCDate();
  const firstWeekdayOffset = getMondayFirstOffset(yearNumber, monthNumber);
  const currentMonthPrefix = `${yearStr}-${monthStr}-`;
  const currentWeekKey = getIsoWeekKeyFromDateKey(todayKey);

  const sessionsByDay: Record<number, ProgressSessionSummary> = {};
  const recentSessions: ProgressSessionSummary[] = [];
  const trainedWeekKeys = new Set<string>();
  const thisMonthDateKeys = new Set<string>();
  const thisWeekDateKeys = new Set<string>();

  // Map exerciseKey -> list of { dateKey, dateLabel, weightKg } in chronological order
  const prMap = new Map<
    string,
    { name: string; muscleGroup: string | null; points: { dateKey: string; dateLabel: string; weightKg: number }[] }
  >();

  // Iterate newest-first for recentSessions & calendar
  for (const log of logs) {
    const dateKey = getDateKeyInTimeZone(log.workoutDate, timezone);
    const totalSets = log.exerciseLogs.reduce((sum, ex) => sum + ex.setLogs.length, 0);
    const completedSets = log.exerciseLogs.reduce(
      (sum, ex) => sum + ex.setLogs.filter((setLog) => setLog.isCompleted).length,
      0,
    );
    const hasActivity = completedSets > 0 || Boolean(log.completedAt);
    const isCompleted = Boolean(log.completedAt) || (totalSets > 0 && completedSets === totalSets);
    const weekKey = getIsoWeekKeyFromDateKey(dateKey);

    if (hasActivity) {
      trainedWeekKeys.add(weekKey);
      if (dateKey.startsWith(currentMonthPrefix)) {
        thisMonthDateKeys.add(dateKey);
      }
      if (weekKey === currentWeekKey) {
        thisWeekDateKeys.add(dateKey);
      }
    }

    const dayOfMonth = dateKey.startsWith(currentMonthPrefix) ? Number(dateKey.slice(8, 10)) : null;
    const summary: ProgressSessionSummary = {
      id: log.id,
      title: log.title || formatWorkoutDate(log.workoutDate, timezone),
      dateLabel: `${formatShortDate(dateKey)}/${dateKey.slice(0, 4)}`,
      dayOfMonth,
      exerciseCount: log.exerciseLogs.length,
      completedSets,
      totalSets,
      isCompleted,
    };

    if (recentSessions.length < 25) {
      recentSessions.push(summary);
    }

    if (dayOfMonth !== null && hasActivity && !sessionsByDay[dayOfMonth]) {
      sessionsByDay[dayOfMonth] = summary;
    }
  }

  // Iterate oldest-first to build chronological PR progression per exercise
  for (let i = logs.length - 1; i >= 0; i--) {
    const log = logs[i];
    const dateKey = getDateKeyInTimeZone(log.workoutDate, timezone);
    const dateLabel = formatShortDate(dateKey);

    for (const ex of log.exerciseLogs) {
      const weights = ex.setLogs
        .filter((s) => s.isCompleted || typeof s.actualWeightKg === "number")
        .map((s) => s.actualWeightKg)
        .filter((w): w is number => typeof w === "number" && w > 0);

      if (weights.length === 0) {
        continue;
      }

      const sessionMax = Math.max(...weights);
      const key = ex.catalogItemId || ex.exerciseName.toLowerCase();
      const existing = prMap.get(key) ?? {
        name: ex.exerciseName,
        muscleGroup: ex.muscleGroup,
        points: [],
      };

      // Merge same-day entries by keeping the higher weight
      const lastPoint = existing.points[existing.points.length - 1];
      if (lastPoint && lastPoint.dateKey === dateKey) {
        lastPoint.weightKg = Math.max(lastPoint.weightKg, sessionMax);
      } else {
        existing.points.push({ dateKey, dateLabel, weightKg: sessionMax });
      }

      prMap.set(key, existing);
    }
  }

  const prItems: ProgressPrItem[] = Array.from(prMap.entries())
    .map(([key, data]) => {
      const bestWeightKg = Math.max(...data.points.map((p) => p.weightKg));
      const firstWeight = data.points[0]?.weightKg ?? bestWeightKg;
      const latestWeight = data.points[data.points.length - 1]?.weightKg ?? bestWeightKg;
      const deltaKg = Number((latestWeight - firstWeight).toFixed(1));

      return {
        key,
        name: data.name,
        muscleGroup: data.muscleGroup,
        bestWeightKg,
        deltaKg,
        history: data.points.map(({ dateLabel, weightKg }) => ({ dateLabel, weightKg })),
      };
    })
    .sort((a, b) => {
      if (b.deltaKg !== a.deltaKg) return b.deltaKg - a.deltaKg;
      if (b.history.length !== a.history.length) return b.history.length - a.history.length;
      return b.bestWeightKg - a.bestWeightKg;
    })
    .slice(0, 20);

  // Calculate consecutive week streak (counting current week if trained, or starting from last week)
  let weekStreak = 0;
  let cursorWeek = trainedWeekKeys.has(currentWeekKey) ? currentWeekKey : getPreviousIsoWeekKey(currentWeekKey);
  while (trainedWeekKeys.has(cursorWeek) && weekStreak < 52) {
    weekStreak += 1;
    cursorWeek = getPreviousIsoWeekKey(cursorWeek);
  }

  const improvedPrCount = prItems.filter((item) => item.deltaKg > 0).length;

  return (
    <AppShell>
      <HistoryProgressView
        monthNumber={monthNumber}
        yearNumber={yearNumber}
        daysInMonth={daysInMonth}
        firstWeekdayOffset={firstWeekdayOffset}
        todayDayOfMonth={todayDayOfMonth}
        weekStreak={weekStreak}
        thisMonthCount={thisMonthDateKeys.size}
        thisWeekCount={thisWeekDateKeys.size}
        thisWeekTarget={trainingDaysCount > 0 ? trainingDaysCount : 5}
        improvedPrCount={improvedPrCount}
        sessionsByDay={sessionsByDay}
        prItems={prItems}
        recentSessions={recentSessions}
      />
    </AppShell>
  );
}
