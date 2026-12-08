import { useEffect, useRef } from "react";
import {
  LONG_BREAK_EVERY,
  POMODORO_DURATIONS,
  POMODORO_LABELS,
  type PomodoroMode,
} from "../../lib/pomodoro";
import type { PomodoroState } from "../../hooks/usePomodoro";
import type { Task } from "../../types";
import { PomodoroRing } from "./PomodoroRing";

const MODES: PomodoroMode[] = ["focus", "short", "long"];

interface FullscreenPomodoroProps {
  timer: PomodoroState;
  tasks: Task[];
  onClose: () => void;
}

/** Immersive timer view. Requests native fullscreen when the browser allows it. */
export function FullscreenPomodoro({ timer, tasks, onClose }: FullscreenPomodoroProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const element = overlayRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (element?.requestFullscreen) {
      void element.requestFullscreen().catch(() => {
        // The fixed overlay still fills the viewport when native fullscreen is denied.
      });
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeRef.current();
    }
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  const total = POMODORO_DURATIONS[timer.mode];
  const selectedTask = tasks.find((task) => task.id === timer.selectedTaskId);
  const startLabel = timer.running
    ? "Pause"
    : timer.remaining < total
      ? "Resume"
      : "Start";
  const cycleProgress =
    timer.mode === "long" ? LONG_BREAK_EVERY : timer.completedFocus % LONG_BREAK_EVERY;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Full screen Pomodoro"
      className="fixed inset-0 z-[70] overflow-y-auto bg-panel text-cream"
    >
      <div className="flex min-h-full flex-col px-5 py-5 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-serif text-2xl leading-none">Pomodoro</p>
            <p className="mt-1 text-xs text-sage">Full screen focus</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={timer.toggleSound}
              aria-pressed={timer.soundOn}
              className={`min-h-10 rounded-full px-4 text-xs font-semibold transition-colors ${
                timer.soundOn
                  ? "bg-sun text-ink hover:bg-cream"
                  : "bg-white/10 text-cream hover:bg-white/20"
              }`}
            >
              {timer.soundOn ? "Alarm on" : "Alarm off"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-full bg-white/10 px-4 text-xs font-semibold text-cream transition-colors hover:bg-white/20"
            >
              Exit full screen
            </button>
          </div>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Timer mode">
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={timer.mode === mode}
                onClick={() => timer.selectMode(mode)}
                className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
                  timer.mode === mode
                    ? "bg-cream text-ink"
                    : "bg-white/10 text-cream hover:bg-white/20"
                }`}
              >
                {POMODORO_LABELS[mode]}
              </button>
            ))}
          </div>

          <PomodoroRing
            mode={timer.mode}
            remaining={timer.remaining}
            total={total}
            className="mt-8 h-[min(72vw,30rem)] w-[min(72vw,30rem)]"
            timerClassName="text-[clamp(4rem,18vw,9rem)]"
          />

          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={timer.toggle}
              className="inline-flex min-h-14 items-center justify-center rounded-full bg-cream px-10 text-lg font-semibold text-ink transition-colors hover:bg-white"
            >
              {startLabel}
            </button>
            <button
              type="button"
              onClick={timer.reset}
              className="inline-flex min-h-14 items-center justify-center rounded-full bg-white/10 px-6 text-lg font-semibold text-cream transition-colors hover:bg-white/20"
            >
              Reset
            </button>
          </div>

          <p className="mt-6 max-w-md text-sm text-sage">
            {selectedTask ? (
              <>
                Focusing on <span className="font-semibold text-cream">{selectedTask.title}</span>
              </>
            ) : (
              "No task linked — just focus."
            )}
          </p>

          {timer.notice ? (
            <div
              role="status"
              className="mt-5 flex max-w-md items-start justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3 text-left"
            >
              <p className="text-sm leading-normal text-cream">{timer.notice}</p>
              <button
                type="button"
                onClick={timer.dismissNotice}
                aria-label="Dismiss timer notice"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-sage transition-colors hover:bg-white/10 hover:text-cream"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ×
                </span>
              </button>
            </div>
          ) : null}
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-3 pb-2 text-xs text-sage">
          <div
            className="flex items-center gap-1.5"
            aria-label={`${cycleProgress} of ${LONG_BREAK_EVERY} focus sessions in this cycle`}
          >
            {Array.from({ length: LONG_BREAK_EVERY }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  index < cycleProgress ? "bg-sun" : "bg-white/20"
                }`}
              />
            ))}
          </div>
          <span>Long break after {LONG_BREAK_EVERY} focus sessions</span>
        </footer>
      </div>
    </div>
  );
}
