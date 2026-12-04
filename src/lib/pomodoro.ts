/**
 * Pomodoro timing for the Plan page. Pure — unit-testable.
 * Durations are in seconds; display is mm:ss.
 */

export type PomodoroMode = "focus" | "short" | "long";

export const POMODORO_DURATIONS: Record<PomodoroMode, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

export const POMODORO_LABELS: Record<PomodoroMode, string> = {
  focus: "Focus",
  short: "Short break",
  long: "Long break",
};

/** Four focus sessions earn a long break. */
export const LONG_BREAK_EVERY = 4;

/** Whole seconds left until `endsAt`, clamped at zero. */
export function remainingSeconds(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** Seconds → mm:ss (minutes can exceed 99 for unusually long timers). */
export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * The mode to show after finishing `mode`. Finishing any break returns to
 * focus; finishing focus number 4, 8, 12… earns a long break.
 */
export function nextMode(mode: PomodoroMode, focusSessionsDone: number): PomodoroMode {
  if (mode !== "focus") return "focus";
  return focusSessionsDone > 0 && focusSessionsDone % LONG_BREAK_EVERY === 0
    ? "long"
    : "short";
}

/** 0..1 elapsed fraction, for the progress ring. */
export function elapsedFraction(remaining: number, total: number): number {
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - remaining / total));
}

export interface FocusSessionLike {
  duration_seconds: number;
  completed_at: string;
}

/** Sessions and focused minutes logged on one local calendar day. */
export function focusTotalsForDay(
  sessions: FocusSessionLike[],
  todayISO: string,
): { sessions: number; minutes: number } {
  let count = 0;
  let seconds = 0;
  for (const session of sessions) {
    const day = new Date(session.completed_at).toLocaleDateString("en-CA");
    if (day === todayISO) {
      count += 1;
      seconds += session.duration_seconds;
    }
  }
  return { sessions: count, minutes: Math.round(seconds / 60) };
}
