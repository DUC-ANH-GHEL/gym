import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatWorkoutDate, getDateKeyInTimeZone } from "@/lib/date";
import { AppShell } from "@/components/app-shell";
import { HistoryDetailList, type HistoryDetailExercise } from "@/components/history-detail-list";
import { updateHistoryExerciseWeightAction } from "@/lib/workout-actions";

export default async function HistoryDetailPage({ params }: { params: Promise<{ logId: string }> }) {
  const { logId } = await params;
  const user = await requireUser();
  const profile = user.gymProfile ?? (await prisma.gymProfile.findUnique({ where: { userId: user.id } }));
  const timezone = profile?.timezone || "Asia/Bangkok";

  const workoutLog = await prisma.workoutLog.findFirst({
    where: { id: logId, userId: user.id },
    include: {
      exerciseLogs: {
        include: { setLogs: { orderBy: { setIndex: "asc" } } },
        orderBy: { orderIndex: "asc" },
      },
    },
  });

  if (!workoutLog) {
    notFound();
  }

  const totalVolumeKg = workoutLog.exerciseLogs.reduce(
    (sum, exercise) =>
      sum +
      exercise.setLogs.reduce((setSum, s) => {
        const w = s.actualWeightKg ?? s.targetWeightKg ?? 0;
        const r = s.actualReps ?? s.targetReps ?? 0;
        return w > 0 && r > 0 ? setSum + w * r : setSum;
      }, 0),
    0,
  );

  const exercises: HistoryDetailExercise[] = workoutLog.exerciseLogs.map((exercise) => {
    const weights = exercise.setLogs
      .map((s) => s.actualWeightKg ?? s.targetWeightKg ?? 0)
      .filter((w) => w > 0);
    const reps = exercise.setLogs
      .map((s) => s.actualReps ?? s.targetReps ?? 0)
      .filter((r) => r > 0);

    const weightKg = weights.length > 0 ? Math.max(...weights) : 0;
    const repsLabel =
      reps.length === 0
        ? ""
        : Math.min(...reps) === Math.max(...reps)
          ? `${reps[0]} lần`
          : `${Math.min(...reps)}-${Math.max(...reps)} lần`;

    return {
      id: exercise.id,
      name: exercise.exerciseName,
      muscleGroup: exercise.muscleGroup,
      setCount: exercise.setLogs.length,
      repsLabel,
      weightKg,
    };
  });

  const dateKey = getDateKeyInTimeZone(workoutLog.workoutDate, timezone);
  const [y, m, d] = dateKey.split("-");
  const dateDisplay = `${d}/${m}/${y}`;

  return (
    <AppShell>
      <div className="space-y-3.5">
        <div>
          <Link href="/history" className="inline-flex min-h-[34px] items-center text-[13px] font-black text-[#C8F31D]">
            ← Tiến độ
          </Link>
          <h1 className="mt-1 text-[22px] font-black leading-tight text-[#F9FAFB]">
            {workoutLog.title || formatWorkoutDate(workoutLog.workoutDate, timezone)}
          </h1>
          <p className="mt-0.5 text-[12px] font-semibold text-[#8B919B]">
            {dateDisplay} · {exercises.length} bài
            {totalVolumeKg > 0 ? ` · Volume ${Math.round(totalVolumeKg).toLocaleString("vi-VN")} kg` : ""}
          </p>
        </div>

        <HistoryDetailList
          workoutLogId={workoutLog.id}
          exercises={exercises}
          updateWeightAction={updateHistoryExerciseWeightAction}
        />
      </div>
    </AppShell>
  );
}
