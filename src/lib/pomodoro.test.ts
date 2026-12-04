import { describe, expect, it } from "vitest";
import {
  elapsedFraction,
  focusTotalsForDay,
  formatTimer,
  nextMode,
  remainingSeconds,
} from "./pomodoro";

describe("formatTimer", () => {
  it("formats seconds as mm:ss", () => {
    expect(formatTimer(1500)).toBe("25:00");
    expect(formatTimer(59)).toBe("00:59");
    expect(formatTimer(65)).toBe("01:05");
    expect(formatTimer(0)).toBe("00:00");
  });

  it("clamps negative values and rounds partial seconds up", () => {
    expect(formatTimer(-5)).toBe("00:00");
    expect(formatTimer(64.2)).toBe("01:05");
  });
});

describe("remainingSeconds", () => {
  it("counts whole seconds left and never goes negative", () => {
    expect(remainingSeconds(1_000_000, 1_000_000)).toBe(0);
    expect(remainingSeconds(1_025_000, 1_000_000)).toBe(25);
    expect(remainingSeconds(1_000_500, 1_001_000)).toBe(0);
  });
});

describe("nextMode", () => {
  it("sends the first three focus sessions to a short break", () => {
    expect(nextMode("focus", 1)).toBe("short");
    expect(nextMode("focus", 2)).toBe("short");
    expect(nextMode("focus", 3)).toBe("short");
  });

  it("sends every fourth focus session to a long break", () => {
    expect(nextMode("focus", 4)).toBe("long");
    expect(nextMode("focus", 8)).toBe("long");
  });

  it("returns to focus after any break", () => {
    expect(nextMode("short", 1)).toBe("focus");
    expect(nextMode("long", 4)).toBe("focus");
  });
});

describe("elapsedFraction", () => {
  it("runs from 0 at full time to 1 at zero", () => {
    expect(elapsedFraction(1500, 1500)).toBe(0);
    expect(elapsedFraction(750, 1500)).toBe(0.5);
    expect(elapsedFraction(0, 1500)).toBe(1);
  });

  it("guards zero-length timers", () => {
    expect(elapsedFraction(0, 0)).toBe(1);
  });
});

describe("focusTotalsForDay", () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).toISOString();

  it("counts only sessions on the requested local day", () => {
    const sessions = [
      { duration_seconds: 1500, completed_at: at(4, 9) },
      { duration_seconds: 1500, completed_at: at(4, 14) },
      { duration_seconds: 1500, completed_at: at(3, 20) },
    ];
    expect(focusTotalsForDay(sessions, "2026-12-04")).toEqual({ sessions: 2, minutes: 50 });
  });

  it("returns zero for a day with no sessions", () => {
    expect(focusTotalsForDay([], "2026-12-04")).toEqual({ sessions: 0, minutes: 0 });
  });
});
