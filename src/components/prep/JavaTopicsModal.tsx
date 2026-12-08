import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { fieldLabel, inputClass } from "../ui/form";
import { topicsFor } from "../../lib/tracks";
import type { CustomTopic, HiddenTopic } from "../../types";
import type { WriteResult } from "../../hooks/usePrep";

interface JavaTopicsModalProps {
  customTopics: CustomTopic[];
  hiddenTopics: HiddenTopic[];
  ready: boolean;
  onAdd: (name: string) => Promise<WriteResult>;
  onRemove: (topicId: string) => WriteResult;
  onHide: (topicIndex: number) => WriteResult;
  onRestore: (topicIndex: number) => WriteResult;
  onRestoreAll: () => WriteResult;
  onClose: () => void;
}

/** Add custom Java topics, hide defaults, or restore hidden defaults. */
export function JavaTopicsModal({
  customTopics,
  hiddenTopics,
  ready,
  onAdd,
  onRemove,
  onHide,
  onRestore,
  onRestoreAll,
  onClose,
}: JavaTopicsModalProps) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const defaults = topicsFor("java");
  const hiddenIndices = new Set(hiddenTopics.map((topic) => topic.topic_index));
  const hiddenDefaults = defaults
    .map((label, index) => ({ label, index }))
    .filter((topic) => hiddenIndices.has(topic.index));
  const visibleDefaults = defaults
    .map((label, index) => ({ label, index }))
    .filter((topic) => !hiddenIndices.has(topic.index));

  function applyResult(result: WriteResult): boolean {
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError(null);
    return true;
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    const result = await onAdd(name);
    setBusy(false);
    if (applyResult(result)) setName("");
  }

  function handleRemove(topicId: string) {
    if (applyResult(onRemove(topicId))) setRemovingId(null);
  }

  return (
    <Modal title="Edit Java topics" onClose={onClose}>
      <p className="text-sm leading-normal text-muted">
        Add your own topics or hide defaults you do not need. Hiding a default keeps its
        progress, so restoring it later brings the tick back.
      </p>

      {!ready ? (
        <p role="alert" className="mt-4 rounded-2xl bg-sun px-4 py-3 text-sm font-medium text-ink">
          Topic editing needs the latest database migration (0004). Apply it in Supabase, then
          refresh this page.
        </p>
      ) : null}

      <form onSubmit={(event) => void handleAdd(event)} className="mt-5 grid gap-2" noValidate>
        <label className="grid gap-1.5">
          <span className={fieldLabel}>New topic</span>
          <div className="flex gap-2">
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Streams & Lambdas"
              maxLength={60}
              disabled={!ready}
            />
            <Button
              type="submit"
              variant="success"
              disabled={busy || !ready || !name.trim()}
              className="shrink-0 px-5"
            >
              {busy ? "Adding…" : "Add"}
            </Button>
          </div>
        </label>
      </form>

      {error ? (
        <p role="alert" className="mt-3 rounded-2xl bg-coral px-4 py-3 text-sm font-medium text-ink">
          {error}
        </p>
      ) : null}

      <section className="mt-6" aria-labelledby="visible-topics-title">
        <h3
          id="visible-topics-title"
          className="flex items-baseline justify-between gap-2 text-sm font-bold"
        >
          Visible topics
          <span className="text-xs font-normal text-muted">
            {visibleDefaults.length + customTopics.length} total
          </span>
        </h3>
        <ul className="mt-2 grid gap-1.5">
          {visibleDefaults.map((topic) => (
            <li
              key={`default-${topic.index}`}
              className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-cream px-3 py-2"
            >
              <span className="min-w-0 break-words text-sm font-medium text-ink">{topic.label}</span>
              <button
                type="button"
                disabled={!ready}
                onClick={() => applyResult(onHide(topic.index))}
                className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-coral hover:text-ink disabled:opacity-50"
              >
                Hide
              </button>
            </li>
          ))}

          {customTopics.map((topic) => (
            <li key={topic.id} className="rounded-2xl bg-sage/50 px-3 py-2">
              <div className="flex min-h-8 items-center justify-between gap-3">
                <span className="min-w-0 break-words text-sm font-medium text-ink">
                  {topic.name}
                  <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                    Custom
                  </span>
                </span>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => setRemovingId(topic.id)}
                  className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-coral hover:text-ink disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
              {removingId === topic.id ? (
                <div className="mt-2 rounded-xl bg-white p-3">
                  <p className="text-xs leading-normal text-muted">
                    Remove “{topic.name}” and its progress? This cannot be undone.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleRemove(topic.id)}
                      className="min-h-9 rounded-full bg-coral px-4 text-xs font-semibold text-ink transition-colors hover:bg-coral-deep"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingId(null)}
                      className="min-h-9 rounded-full bg-cream px-4 text-xs font-semibold text-ink transition-colors hover:bg-divider"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}

          {visibleDefaults.length + customTopics.length === 0 ? (
            <li className="rounded-2xl bg-cream px-3 py-4 text-center text-sm text-muted">
              No visible topics. Add one above or restore a default below.
            </li>
          ) : null}
        </ul>
      </section>

      {hiddenDefaults.length > 0 ? (
        <section className="mt-5" aria-labelledby="hidden-topics-title">
          <h3
            id="hidden-topics-title"
            className="flex items-baseline justify-between gap-2 text-sm font-bold"
          >
            Hidden defaults
            <button
              type="button"
              disabled={!ready}
              onClick={() => applyResult(onRestoreAll())}
              className="text-xs font-semibold text-moss underline-offset-2 hover:underline disabled:opacity-50"
            >
              Restore all
            </button>
          </h3>
          <ul className="mt-2 grid gap-1.5">
            {hiddenDefaults.map((topic) => (
              <li
                key={`hidden-${topic.index}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-divider px-3 py-2"
              >
                <span className="min-w-0 break-words text-sm text-muted">{topic.label}</span>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => applyResult(onRestore(topic.index))}
                  className="shrink-0 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-sage disabled:opacity-50"
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-6 flex justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
