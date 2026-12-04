import { useCallback, useEffect, useRef, useState } from "react";
import {
  nextMode,
  POMODORO_DURATIONS,
  remainingSeconds,
  type PomodoroMode,
} from "../lib/pomodoro";

interface UsePomodoroOptions {
  onFocusComplete: (taskId: string | null, durationSeconds: number) => void;
}

export interface PomodoroState {
  mode: PomodoroMode;
  remaining: number;
  running: boolean;
  selectedTaskId: string;
  /** Focus sessions finished on this visit; drives the long-break rhythm. */
  completedFocus: number;
  notice: string | null;
  selectMode: (mode: PomodoroMode) => void;
  selectTask: (taskId: string) => void;
  toggle: () => void;
  reset: () => void;
  focusTask: (taskId: string) => void;
  dismissNotice: () => void;
}

/**
 * Wall-clock Pomodoro timer. Stores the end timestamp instead of decrementing
 * state each second, so throttled background tabs still finish on time.
 */
export function usePomodoro({ onFocusComplete }: UsePomodoroOptions): PomodoroState {
  const [mode, setMode] = useState<PomodoroMode>("focus");
  const [remaining, setRemaining] = useState(POMODORO_DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [completedFocus, setCompletedFocus] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const endsAtRef = useRef<number | null>(null);
  const finishGuardRef = useRef(false);
  const onFocusCompleteRef = useRef(onFocusComplete);

  useEffect(() => {
    onFocusCompleteRef.current = onFocusComplete;
  }, [onFocusComplete]);

  const stopClock = useCallback(() => {
    endsAtRef.current = null;
    finishGuardRef.current = false;
    setRunning(false);
  }, []);

  useEffect(() => {
    if (!running) return;

    function tick() {
      const endsAt = endsAtRef.current;
      if (endsAt == null) return;
      const left = remainingSeconds(endsAt, Date.now());
      if (left > 0) {
        setRemaining(left);
        return;
      }
      if (finishGuardRef.current) return;
      finishGuardRef.current = true;
      endsAtRef.current = null;
      setRunning(false);

      if (mode === "focus") {
        const done = completedFocus + 1;
        setCompletedFocus(done);
        onFocusCompleteRef.current(selectedTaskId || null, POMODORO_DURATIONS.focus);
        const next = nextMode(mode, done);
        setMode(next);
        setRemaining(POMODORO_DURATIONS[next]);
        setNotice(
          next === "long"
            ? "Four focus sessions done — take a 15-minute long break."
            : "Focus session logged — take a 5-minute break.",
        );
      } else {
        setMode("focus");
        setRemaining(POMODORO_DURATIONS.focus);
        setNotice("Break over — ready for another focus session?");
      }
    }

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running, mode, completedFocus, selectedTaskId]);

  const selectMode = useCallback(
    (next: PomodoroMode) => {
      stopClock();
      setMode(next);
      setRemaining(POMODORO_DURATIONS[next]);
      setNotice(null);
    },
    [stopClock],
  );

  const toggle = useCallback(() => {
    setNotice(null);
    if (running) {
      const endsAt = endsAtRef.current;
      if (endsAt != null) setRemaining(remainingSeconds(endsAt, Date.now()));
      stopClock();
      return;
    }
    const seconds = remaining > 0 ? remaining : POMODORO_DURATIONS[mode];
    setRemaining(seconds);
    endsAtRef.current = Date.now() + seconds * 1000;
    finishGuardRef.current = false;
    setRunning(true);
  }, [running, remaining, mode, stopClock]);

  const reset = useCallback(() => {
    stopClock();
    setRemaining(POMODORO_DURATIONS[mode]);
    setNotice(null);
  }, [mode, stopClock]);

  const focusTask = useCallback((taskId: string) => {
    setSelectedTaskId(taskId);
    setMode("focus");
    setRemaining(POMODORO_DURATIONS.focus);
    setNotice(null);
    endsAtRef.current = Date.now() + POMODORO_DURATIONS.focus * 1000;
    finishGuardRef.current = false;
    setRunning(true);
  }, []);

  const selectTask = useCallback((taskId: string) => {
    setSelectedTaskId(taskId);
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  return {
    mode,
    remaining,
    running,
    selectedTaskId,
    completedFocus,
    notice,
    selectMode,
    selectTask,
    toggle,
    reset,
    focusTask,
    dismissNotice,
  };
}
