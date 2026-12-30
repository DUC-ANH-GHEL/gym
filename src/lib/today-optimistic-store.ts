// Tiny client-side store: optimistic progress updates (sets & completed exercises)
// that the server has not confirmed yet. Header counters and progress bars read from it
// and reset as soon as fresh server data arrives.
export type TodayOptimisticSnapshot = {
  setsDelta: number;
  exercisesDelta: number;
  exerciseSetDeltas: Record<string, number>;
  activeExerciseId: string | null;
};

const EMPTY_SNAPSHOT: TodayOptimisticSnapshot = {
  setsDelta: 0,
  exercisesDelta: 0,
  exerciseSetDeltas: {},
  activeExerciseId: null,
};

let snapshot: TodayOptimisticSnapshot = EMPTY_SNAPSHOT;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export const todayOptimisticStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot() {
    return snapshot;
  },
  getServerSnapshot() {
    return EMPTY_SNAPSHOT;
  },
  add(
    setsAmount: number,
    options?: {
      exerciseId?: string;
      completedExercise?: boolean;
      nextExerciseId?: string | null;
    },
  ) {
    const nextExerciseSetDeltas = options?.exerciseId
      ? {
          ...snapshot.exerciseSetDeltas,
          [options.exerciseId]: (snapshot.exerciseSetDeltas[options.exerciseId] ?? 0) + setsAmount,
        }
      : snapshot.exerciseSetDeltas;

    snapshot = {
      setsDelta: snapshot.setsDelta + setsAmount,
      exercisesDelta: snapshot.exercisesDelta + (options?.completedExercise ? 1 : 0),
      exerciseSetDeltas: nextExerciseSetDeltas,
      activeExerciseId: options?.nextExerciseId !== undefined ? options.nextExerciseId : snapshot.activeExerciseId,
    };
    emit();
  },
  reset() {
    if (snapshot !== EMPTY_SNAPSHOT) {
      snapshot = EMPTY_SNAPSHOT;
      emit();
    }
  },
};
