import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { inputClass } from "../ui/form";
import {
  JAVA_STARTER_CODE,
  runJava,
  type JavaRunKind,
  type JavaRunResult,
} from "../../lib/judge0";

const SOURCE_KEY = "trackit.java.source.v1";
const STDIN_KEY = "trackit.java.stdin.v1";
const MAX_SOURCE_CHARS = 60_000;
const RUN_TIMEOUT_MS = 45_000;

const STATUS_TONE: Record<JavaRunKind, string> = {
  success: "bg-moss text-white",
  compile_error: "bg-coral text-ink",
  runtime_error: "bg-coral text-ink",
  time_limit: "bg-sun text-ink",
  error: "bg-coral text-ink",
};

function loadDraft(key: string, fallback = ""): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveDraft(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Draft persistence is best-effort.
  }
}

function OutputBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sage">{label}</h4>
      <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-ink/60 p-3 font-mono text-[13px] leading-relaxed text-cream">
        {text || "(no output)"}
      </pre>
    </div>
  );
}

/**
 * In-browser Java scratchpad for the Prep → Java section. Drafts stay in
 * localStorage; submissions go to Judge0 CE for compilation/execution.
 */
export function JavaPlayground() {
  const [source, setSource] = useState(() => loadDraft(SOURCE_KEY, JAVA_STARTER_CODE));
  const [stdin, setStdin] = useState(() => loadDraft(STDIN_KEY));
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<JavaRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => saveDraft(SOURCE_KEY, source), [source]);
  useEffect(() => saveDraft(STDIN_KEY, stdin), [stdin]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(async () => {
    if (running) return;
    if (!source.trim()) {
      setRunError("Write some Java first.");
      return;
    }
    if (source.length > MAX_SOURCE_CHARS) {
      setRunError(`Keep the program under ${MAX_SOURCE_CHARS.toLocaleString()} characters.`);
      return;
    }

    setRunning(true);
    setRunError(null);
    setResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), RUN_TIMEOUT_MS);

    try {
      setResult(await runJava(source, stdin, controller.signal));
    } catch (error) {
      setRunError(
        controller.signal.aborted
          ? "The run timed out after 45 seconds. Try again."
          : error instanceof Error
            ? error.message
            : "Could not run the code.",
      );
    } finally {
      window.clearTimeout(timeout);
      if (abortRef.current === controller) abortRef.current = null;
      setRunning(false);
    }
  }, [running, source, stdin]);

  function handleEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void run();
    }
  }

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif text-2xl">Java practice runner</h2>
          <p className="mt-1 text-sm text-muted">
            Write Java, compile it, and run it against your own input without leaving Prep.
          </p>
        </div>
        <span className="rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-ink">
          JDK 17 · Judge0
        </span>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-panel px-4 py-2 text-xs text-sage">
          <span className="font-mono font-semibold">Main.java</span>
          <span>
            {source.length.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()} chars
          </span>
        </div>
        <textarea
          value={source}
          onChange={(event) => setSource(event.target.value)}
          onKeyDown={handleEditorKeyDown}
          aria-label="Java source code"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          className="block min-h-[26rem] w-full resize-y bg-panel px-4 py-3 font-mono text-[13px] leading-relaxed text-cream outline-none placeholder:text-sage/60"
          style={{ tabSize: 2 }}
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="grid gap-1.5">
          <span className="text-sm font-semibold">Standard input</span>
          <textarea
            className={`${inputClass} min-h-24 resize-y font-mono text-sm`}
            value={stdin}
            onChange={(event) => setStdin(event.target.value)}
            placeholder="Optional stdin for Scanner…"
            aria-label="Standard input"
          />
        </label>
        <div className="flex flex-wrap gap-2 sm:flex-col">
          <Button type="button" variant="success" onClick={() => void run()} disabled={running}>
            {running ? "Running…" : "Compile & run"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setConfirmReset(true)}>
            Reset code
          </Button>
        </div>
      </div>

      <p className="mt-2 text-xs text-muted">
        Keep the public class named <code className="font-mono font-semibold">Main</code> and
        press Ctrl/⌘ + Enter to run. Code and stdin are sent to Judge0 CE, a third-party
        service — avoid pasting secrets.
      </p>

      <div className="mt-4 rounded-2xl bg-panel p-4 text-cream" aria-live="polite">
        {runError ? (
          <p role="alert" className="rounded-xl bg-coral px-3 py-2 text-sm font-semibold text-ink">
            {runError}
          </p>
        ) : result ? (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[result.kind]}`}
              >
                {result.status}
              </span>
              {result.time ? (
                <span className="text-xs text-sage">Time {result.time}s</span>
              ) : null}
              {result.memory ? (
                <span className="text-xs text-sage">
                  Memory {Math.round(result.memory / 1024)} MB
                </span>
              ) : null}
            </div>
            {result.compileOutput ? (
              <OutputBlock label="Compiler output" text={result.compileOutput} />
            ) : null}
            {result.stderr ? <OutputBlock label="stderr" text={result.stderr} /> : null}
            <OutputBlock label="stdout" text={result.stdout} />
            {result.message ? <OutputBlock label="Judge message" text={result.message} /> : null}
          </div>
        ) : (
          <p className="text-sm text-sage">
            {running
              ? "Compiling and running on Judge0…"
              : "Run your code to see compiler and runtime output here."}
          </p>
        )}
      </div>

      {confirmReset ? (
        <ConfirmDialog
          title="Reset code"
          message="Replace the editor with the starter program? Your current draft will be lost."
          confirmLabel="Reset"
          onConfirm={() => {
            setSource(JAVA_STARTER_CODE);
            setResult(null);
            setRunError(null);
            setConfirmReset(false);
          }}
          onClose={() => setConfirmReset(false)}
        />
      ) : null}
    </Card>
  );
}
