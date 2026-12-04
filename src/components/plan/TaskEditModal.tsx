import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { fieldLabel, inputClass } from "../ui/form";
import { TASK_PRIORITIES, type Task, type TaskPriority } from "../../types";
import type { TaskPatch, WriteResult } from "../../hooks/usePlan";

interface TaskEditModalProps {
  task: Task;
  onSave: (patch: TaskPatch) => WriteResult;
  onClose: () => void;
}

/** Edit a task's title, notes, priority and due date. */
export function TaskEditModal({ task, onSave, onClose }: TaskEditModalProps) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [dueOn, setDueOn] = useState(task.due_on ?? "");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Give the task a title.");
      return;
    }
    const result = onSave({
      title: title.trim(),
      notes: notes.trim() || null,
      priority,
      due_on: dueOn || null,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onClose();
  }

  return (
    <Modal title="Edit task" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
        {error ? (
          <p role="alert" className="rounded-2xl bg-coral px-4 py-3 text-sm font-medium text-ink">
            {error}
          </p>
        ) : null}

        <label className="grid gap-1.5">
          <span className={fieldLabel}>Task *</span>
          <input
            className={inputClass}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Finish the DSA revision sheet"
            required
          />
        </label>

        <label className="grid gap-1.5">
          <span className={fieldLabel}>Due date</span>
          <input
            className={inputClass}
            type="date"
            value={dueOn}
            onChange={(e) => setDueOn(e.target.value)}
          />
        </label>

        <fieldset className="grid gap-1.5">
          <legend className={fieldLabel}>Priority</legend>
          <div className="flex gap-2">
            {TASK_PRIORITIES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPriority(value)}
                aria-pressed={priority === value}
                className={`min-h-9 rounded-full px-4 text-xs font-semibold capitalize transition-colors ${
                  priority === value ? "bg-ink text-cream" : "bg-cream text-ink hover:bg-divider"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="grid gap-1.5">
          <span className={fieldLabel}>Notes</span>
          <textarea
            className={`${inputClass} min-h-28 resize-y`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything you want to remember about this task…"
          />
        </label>

        <div className="mt-2 flex flex-wrap gap-3">
          <Button type="submit" variant="success">
            Save changes
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
