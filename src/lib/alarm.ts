/**
 * Small Web Audio alarm for the Pomodoro timer. No audio files needed:
 * three short chimes are synthesised in the browser.
 */

type AudioContextConstructor = typeof AudioContext;

let context: AudioContext | null = null;

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const legacyWindow = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? legacyWindow.webkitAudioContext ?? null;
}

function getContext(): AudioContext | null {
  const Constructor = audioContextConstructor();
  if (!Constructor) return null;
  if (!context) context = new Constructor();
  return context;
}

/** Call from a user gesture so the browser allows the finish chime later. */
export function primeAlarm(): void {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
}

/** Play three soft ascending chimes. Safe to call when audio is unavailable. */
export function playAlarm(): void {
  const ctx = getContext();
  if (!ctx) return;

  const schedule = () => {
    const start = ctx.currentTime;
    [660, 770, 880].forEach((frequency, index) => {
      const at = start + index * 0.32;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);

      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.3);
    });
  };

  if (ctx.state === "suspended") {
    void ctx.resume().then(schedule).catch(() => {});
  } else {
    schedule();
  }
}
