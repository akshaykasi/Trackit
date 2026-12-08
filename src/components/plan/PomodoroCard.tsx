import { useState } from "react";
import {
  LONG_BREAK_EVERY,
  POMODORO_DURATIONS,
  POMODORO_LABELS,
  type PomodoroMode,
} from "../../lib/pomodoro";
import type { PomodoroState } from "../../hooks/usePomodoro";
import type { Task } from "../../types";
import { FullscreenPomodoro } from "./FullscreenPomodoro";
import { PomodoroRing } from "./PomodoroRing";

const MODES: PomodoroMode[] = ["focus", "short", "long"];

interface PomodoroCardProps {
  timer: PomodoroState;
  tasks: Task[];
  todaySessions: number;
  todayMinutes: number;
}

/** Dark timer card: mode tabs, ring, controls, task link and today's totals. */
export function PomodoroCard({ timer, tasks, todaySessions, todayMinutes }: PomodoroCardProps) {
  const [fullscreen, setFullscreen] = useState(false);
  const total = POMODORO_DURATIONS[timer.mode];
  const cycleProgress =
    timer.mode === "long" ? LONG_BREAK_EVERY : timer.completedFocus % LONG_BREAK_EVERY;
  const startLabel = timer.running
    ? "Pause"
    : timer.remaining < total
      ? "Resume"
      : "Start";

  return (
    <>
      <section
        aria-labelledby="pomodoro-title"
        className="rounded-[28px] bg-panel p-6 text-cream shadow-[0_18px_50px_rgba(27,42,31,0.18)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="pomodoro-title" className="font-serif text-2xl leading-none">
            Pomodoro
          </h2>
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-sage">
            {todaySessions > 0
              ? `Today · ${todaySessions} sessions · ${todayMinutes} min`
              : "No focus sessions yet today"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Timer mode">
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={timer.mode === mode}
              onClick={() => timer.selectMode(mode)}
              className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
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
          className="mx-auto mt-5 h-56 w-56"
        />

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={timer.toggle}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-cream px-8 text-base font-semibold text-ink transition-colors hover:bg-white"
          >
            {startLabel}
          </button>
          <button
            type="button"
            onClick={timer.reset}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-white/10 px-5 text-base font-semibold text-cream transition-colors hover:bg-white/20"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-white/10 px-5 text-base font-semibold text-cream transition-colors hover:bg-white/20"
          >
            Full screen
          </button>
        </div>

        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={timer.toggleSound}
            aria-pressed={timer.soundOn}
            className={`inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold transition-colors ${
              timer.soundOn
                ? "bg-sun text-ink hover:bg-cream"
                : "bg-white/10 text-cream hover:bg-white/20"
            }`}
          >
            {timer.soundOn ? "Alarm on" : "Alarm off"}
          </button>
        </div>

        <label className="mt-5 grid gap-1.5">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-sage">Focus on</span>
          <select
            value={timer.selectedTaskId}
            onChange={(e) => timer.selectTask(e.target.value)}
            disabled={timer.running}
            className="w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-cream outline-none transition-colors focus:border-sun disabled:opacity-60"
          >
            <option value="" className="text-ink">
              No task — just focus
            </option>
            {tasks.map((task) => (
              <option key={task.id} value={task.id} className="text-ink">
                {task.title}
              </option>
            ))}
          </select>
          {tasks.length === 0 ? (
            <span className="text-xs text-sage">
              Add a task below to link your focus sessions to it.
            </span>
          ) : null}
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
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
          <p className="text-xs text-sage">Long break after {LONG_BREAK_EVERY} focus sessions</p>
        </div>

        {timer.notice ? (
          <div
            role="status"
            className="mt-4 flex items-start justify-between gap-2 rounded-2xl bg-white/10 px-4 py-3"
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
      </section>

      {fullscreen ? (
        <FullscreenPomodoro
          timer={timer}
          tasks={tasks}
          onClose={() => setFullscreen(false)}
        />
      ) : null}
    </>
  );
}
