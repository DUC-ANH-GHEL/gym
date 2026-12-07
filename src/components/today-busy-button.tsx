"use client";

import { PendingButton } from "@/components/ui";

export function TodayBusyButton({
  action,
  exerciseLogId,
  workoutDayExerciseId,
  busyIds,
  className,
}: {
  action: (formData: FormData) => Promise<void>;
  exerciseLogId: string | null;
  workoutDayExerciseId?: string;
  busyIds?: string;
  className?: string;
}) {
  return (
    <form action={action} className="shrink-0">
      <input type="hidden" name="exerciseLogId" value={exerciseLogId ?? ""} />
      <input type="hidden" name="workoutDayExerciseId" value={workoutDayExerciseId ?? ""} />
      <input type="hidden" name="busyIds" value={busyIds ?? ""} />
      <PendingButton
        className={
          className ??
          "inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-full border border-[#F59E0B]/45 bg-[#2A1F08] px-3 text-[12px] font-black text-[#FCD34D] active:scale-[0.98]"
        }
        pendingLabel="Đang đổi..."
      >
        Máy bận
      </PendingButton>
    </form>
  );
}
