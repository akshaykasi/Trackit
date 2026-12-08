import {
  elapsedFraction,
  formatTimer,
  POMODORO_LABELS,
  type PomodoroMode,
} from "../../lib/pomodoro";

const RING_COLORS: Record<PomodoroMode, string> = {
  focus: "#F6D58A",
  short: "#F2765A",
  long: "#CFE3D2",
};

const RADIUS = 96;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface PomodoroRingProps {
  mode: PomodoroMode;
  remaining: number;
  total: number;
  className?: string;
  timerClassName?: string;
}

/** Progress ring + mm:ss display, shared by the card and fullscreen timer. */
export function PomodoroRing({
  mode,
  remaining,
  total,
  className = "h-56 w-56",
  timerClassName = "text-6xl",
}: PomodoroRingProps) {
  const fraction = elapsedFraction(remaining, total);

  return (
    <div className={`relative grid place-items-center ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 220 220" className="absolute inset-0 h-full w-full">
        <circle
          cx="110"
          cy="110"
          r={RADIUS}
          fill="none"
          stroke="rgba(246, 241, 231, 0.16)"
          strokeWidth="12"
        />
        <circle
          cx="110"
          cy="110"
          r={RADIUS}
          fill="none"
          stroke={RING_COLORS[mode]}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
          transform="rotate(-90 110 110)"
          className="transition-[stroke-dashoffset] duration-300 ease-linear"
        />
      </svg>
      <div className="relative text-center">
        <p
          role="timer"
          aria-live="off"
          className={`font-serif leading-none tabular-nums ${timerClassName}`}
        >
          {formatTimer(remaining)}
        </p>
        <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-sage">
          {POMODORO_LABELS[mode]}
        </p>
      </div>
    </div>
  );
}
