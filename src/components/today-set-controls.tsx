"use client";

import type { FormEvent } from "react";
import { useEffect, useState, useTransition } from "react";
import {
  clampWorkoutWeightKg,
  finalizeWorkoutWeightInput,
  formatWorkoutWeightKg,
  MAX_WORKOUT_WEIGHT_KG,
  updateWorkoutWeightInput,
} from "@/lib/workout-set-entry";
import { EXERCISE_REST_SECONDS, SET_REST_SECONDS } from "@/lib/workout-rest";
import { InstantRestBar } from "@/components/instant-rest-bar";

const TEXT = {
  weight: "T\u1ea1",
  weightInput: "Nh\u1eadp t\u1ea1",
  target: "M\u1ee5c ti\u00eau",
  decreaseWeight: "Gi\u1ea3m t\u1ea1",
  increaseWeight: "T\u0103ng t\u1ea1",
  repUnit: "l\u1ea7n",
  waitRest: "\u0110ang ngh\u1ec9",
  saving: "\u0110ang l\u01b0u...",
};

function SubmitSetButton({
  className,
  formId,
  restLocked,
  setNumber,
  saving,
}: {
  className?: string;
  formId?: string;
  restLocked: boolean;
  setNumber: number;
  saving: boolean;
}) {
  const disabled = restLocked || saving;
  const label = restLocked ? TEXT.waitRest : saving ? TEXT.saving : `Xong set ${setNumber}`;

  return (
    <button
      type="submit"
      form={formId}
      disabled={disabled}
      className={
        className ??
        "fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-30 min-h-[56px] w-[calc(100%-24px)] max-w-[456px] -translate-x-1/2 rounded-[16px] bg-[#C8F31D] px-4 py-2.5 text-[18px] font-black text-[#0A0B0D] shadow-none transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#2A2F36] disabled:text-[#B6BBC4] disabled:shadow-none disabled:active:scale-100"
      }
      aria-live="polite"
    >
      {label}
    </button>
  );
}

export function TodaySetControls({
  formId,
  hideSubmitButton = false,
  setCount,
  setLogId,
  setNumber,
  defaultWeightKg,
  defaultReps,
  restDueAtMs,
  isLastSet,
  action,
  onOptimisticSubmit,
  onWeightChange,
  onFailed,
}: {
  formId?: string;
  hideSubmitButton?: boolean;
  setCount?: number;
  setLogId: string;
  setNumber: number;
  defaultWeightKg: number | null;
  defaultReps: number | null;
  restDueAtMs: number | null;
  isLastSet: boolean;
  action: (formData: FormData) => Promise<void>;
  onOptimisticSubmit?: (values: { weightKg: number; reps: number }) => void;
  onWeightChange?: (weightKg: number) => void;
  onFailed?: () => void;
}) {
  const [isSaving, startTransition] = useTransition();
  const [weightKg, setWeightKg] = useState(() => clampWorkoutWeightKg(defaultWeightKg ?? 0));
  const [weightText, setWeightText] = useState(() => formatWorkoutWeightKg(clampWorkoutWeightKg(defaultWeightKg ?? 0)));
  const reps = defaultReps ?? 0;
  const [now, setNow] = useState(() => Date.now());
  // Start the rest lock locally on tap; the server response replaces it with the real one.
  const [optimisticDueAtMs, setOptimisticDueAtMs] = useState<number | null>(null);
  const effectiveDueAtMs = Math.max(restDueAtMs ?? 0, optimisticDueAtMs ?? 0);
  const restLocked = effectiveDueAtMs > now;

  function updateWeight(nextWeight: number, nextText?: string) {
    setWeightKg(nextWeight);
    setWeightText(nextText ?? formatWorkoutWeightKg(nextWeight));
    onWeightChange?.(nextWeight);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const weightInput = event.currentTarget.elements.namedItem("actualWeightKg");
    if (!(weightInput instanceof HTMLInputElement)) {
      return;
    }

    const nextText = finalizeWorkoutWeightInput(weightInput.value, weightKg);
    const nextWeight = clampWorkoutWeightKg(Number(nextText));
    weightInput.value = nextText;
    updateWeight(nextWeight, nextText);

    const formData = new FormData(event.currentTarget);
    onOptimisticSubmit?.({ weightKg: nextWeight, reps });
    const startedAt = Date.now();
    setNow(startedAt);
    setOptimisticDueAtMs(startedAt + (isLastSet ? EXERCISE_REST_SECONDS : SET_REST_SECONDS) * 1000);
    startTransition(async () => {
      try {
        await action(formData);
      } catch (error) {
        setOptimisticDueAtMs(null);
        if (onFailed) {
          onFailed();
          return;
        }
        throw error;
      }
    });
  }

  useEffect(() => {
    if (!restLocked) {
      return;
    }

    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [restLocked]);

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-1.5">
      <input type="hidden" name="setLogId" value={setLogId} />
      <input type="hidden" name="isCompleted" value="on" />
      <input type="hidden" name="actualReps" value={formatWorkoutWeightKg(reps)} />

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[15px] border border-[#232730] bg-[#0D0F12] p-2">
          <div className="flex items-center justify-between px-0.5 text-[11px] font-bold text-[#8B919B]">
            <span>{TEXT.weight}</span>
            <span className="text-[10px] text-[#6B7280]">kg</span>
          </div>
          <div className="mt-1.5 grid grid-cols-[32px_minmax(0,1fr)_32px] items-center gap-1">
            <button
              type="button"
              disabled={restLocked}
              className="flex h-9 items-center justify-center rounded-full bg-[#1B1F26] text-[20px] font-bold text-[#F4F5F7] active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100"
              onClick={() => updateWeight(clampWorkoutWeightKg(weightKg - 2.5))}
              aria-label={TEXT.decreaseWeight}
            >
              −
            </button>
            <label className="flex min-w-0 items-center justify-center rounded-[12px] bg-[#14171D] px-1 py-1 text-center text-[15px] font-black text-[#F4F5F7]">
              <input
                type="number"
                min={0}
                max={MAX_WORKOUT_WEIGHT_KG}
                step={0.5}
                inputMode="decimal"
                name="actualWeightKg"
                value={weightText}
                disabled={restLocked}
                onChange={(event) => {
                  const nextInput = updateWorkoutWeightInput(event.target.value, weightKg);
                  updateWeight(nextInput.weightKg, nextInput.text);
                }}
                onBlur={(event) => {
                  const nextText = finalizeWorkoutWeightInput(event.target.value, weightKg);
                  const nextWeight = clampWorkoutWeightKg(Number(nextText));
                  updateWeight(nextWeight, nextText);
                }}
                className="w-[68px] bg-transparent text-center text-[24px] font-black tabular-nums text-[#F4F5F7] outline-none disabled:opacity-70"
                aria-label={TEXT.weightInput}
              />
            </label>
            <button
              type="button"
              disabled={restLocked}
              className="flex h-9 items-center justify-center rounded-full bg-[#1B1F26] text-[20px] font-bold text-[#F4F5F7] active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100"
              onClick={() => updateWeight(clampWorkoutWeightKg(weightKg + 2.5))}
              aria-label={TEXT.increaseWeight}
            >
              +
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[15px] border border-[#232730] bg-[#0D0F12] p-2">
          <div className="flex items-center justify-between px-0.5 text-[11px] font-bold text-[#8B919B]">
            <span>{TEXT.target}</span>
            <span className="text-[10px] text-[#6B7280]">{setCount ? "set × lần" : "số lần"}</span>
          </div>
          <div className="mt-1.5 flex h-9 items-center justify-center rounded-[12px] bg-[#14171D] px-2 text-center text-[15px] font-black text-[#F4F5F7]">
            <span className="min-w-0 whitespace-nowrap tabular-nums">
              {setCount ? `${setCount} set × ${reps || 0} ${TEXT.repUnit}` : `${reps || 0} ${TEXT.repUnit}`}
            </span>
          </div>
        </div>
      </div>

      {!hideSubmitButton ? <SubmitSetButton formId={formId} restLocked={restLocked} setNumber={setNumber} saving={isSaving} /> : null}
      {optimisticDueAtMs && !onOptimisticSubmit ? (
        <InstantRestBar dueAtMs={optimisticDueAtMs} totalSeconds={isLastSet ? EXERCISE_REST_SECONDS : SET_REST_SECONDS} />
      ) : null}
    </form>
  );
}
