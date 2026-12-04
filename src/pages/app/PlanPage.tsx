import { useEffect, useState, type FormEvent } from "react";
import { usePlan } from "../../hooks/usePlan";
import { usePomodoro } from "../../hooks/usePomodoro";
import { PomodoroCard } from "../../components/plan/PomodoroCard";
import { TaskEditModal } from "../../components/plan/TaskEditModal";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { fieldLabel, inputClass } from "../../components/ui/form";
import { dayKey, formatDate } from "../../lib/format";
import { focusTotalsForDay } from "../../lib/pomodoro";
import { groupTasks, sortTasks, taskUrgency } from "../../lib/tasks";
import { TASK_PRIORITIES, type Task, type TaskPriority } from "../../types";

const PRIORITY_CHIP: Record<TaskPriority, string> = {
  high: "bg-coral text-ink",
  medium: "bg-sun text-ink",
  low: "bg-cream text-muted",
};

interface TaskRowProps {
  task: Task;
  todayISO: string;
  focusing: boolean;
  onToggle: () => void;
  onFocus: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TaskRow({ task, todayISO, focusing, onToggle, onFocus, onEdit, onDelete }: TaskRowProps) {
  const urgency = task.due_on ? taskUrgency(task.due_on, todayISO) : null;
  const dueClass = task.completed
    ? "bg-cream text-muted"
    : urgency === "overdue"
      ? "bg-coral text-ink"
      : urgency === "today"
        ? "bg-sun text-ink"
        : "bg-cream text-muted";
  const dueLabel = task.completed
    ? `Due ${formatDate(task.due_on)}`
    : urgency === "overdue"
      ? `Overdue · ${formatDate(task.due_on)}`
      : urgency === "today"
        ? "Due today"
        : urgency === "upcoming"
          ? `Due ${formatDate(task.due_on)}`
          : "";

  return (
    <li className="rounded-3xl bg-white p-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={task.completed}
          aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
          className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs font-bold transition-colors ${
            task.completed
              ? "border-moss bg-moss text-white"
              : "border-divider bg-white hover:border-moss"
          }`}
        >
          {task.completed ? "✓" : ""}
        </button>

        <div className="min-w-0 flex-1">
          <h3
            className={`break-words font-bold ${
              task.completed ? "text-muted line-through" : "text-ink"
            }`}
          >
            {task.title}
          </h3>
          {task.notes ? (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted">{task.notes}</p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${PRIORITY_CHIP[task.priority]}`}
            >
              {task.priority}
            </span>
            {task.due_on ? (
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${dueClass}`}>
                {dueLabel}
              </span>
            ) : null}
            {focusing ? (
              <span className="rounded-full bg-moss px-2.5 py-1 text-xs font-semibold text-white">
                Focusing
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${task.title}`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-coral hover:text-ink"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1 pl-9">
        {!task.completed ? (
          <button
            type="button"
            onClick={onFocus}
            aria-label={`Start a focus session for ${task.title}`}
            className="inline-flex min-h-9 items-center rounded-full bg-sage px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-sage-deep"
          >
            Focus
          </button>
        ) : null}
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${task.title}`}
          className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold text-muted transition-colors hover:bg-cream hover:text-ink"
        >
          Edit
        </button>
      </div>
    </li>
  );
}

interface TaskFormState {
  title: string;
  priority: TaskPriority;
  due_on: string;
}

const INITIAL_FORM: TaskFormState = { title: "", priority: "medium", due_on: "" };

/** Plan page: to-do list plus a Pomodoro timer that logs focus sessions. */
export function PlanPage() {
  const {
    tasks,
    sessions,
    loading,
    error,
    setError,
    addTask,
    updateTask,
    toggleTask,
    removeTask,
    logFocusSession,
  } = usePlan();
  const timer = usePomodoro({ onFocusComplete: logFocusSession });

  const [form, setForm] = useState<TaskFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [todayISO] = useState(() => dayKey(new Date().toISOString()));
  const groups = groupTasks(tasks, todayISO);
  const activeTasks = sortTasks(
    tasks.filter((task) => !task.completed),
    todayISO,
  );
  const totals = focusTotalsForDay(sessions, todayISO);
  const { selectedTaskId, selectTask } = timer;

  // A deleted or completed task must not stay selected on the timer.
  useEffect(() => {
    if (selectedTaskId && !tasks.some((task) => task.id === selectedTaskId && !task.completed)) {
      selectTask("");
    }
  }, [tasks, selectedTaskId, selectTask]);

  const deletingTask = tasks.find((task) => task.id === deletingId);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!form.title.trim()) {
      setFormError("Give the task a short title.");
      return;
    }
    setAdding(true);
    const result = await addTask({
      title: form.title.trim(),
      notes: null,
      priority: form.priority,
      due_on: form.due_on || null,
    });
    setAdding(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setForm(INITIAL_FORM);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <h1 className="font-serif text-4xl leading-none">Plan</h1>
          <p className="mt-2 text-sm text-muted">Tasks and focused sprints, in one place.</p>
        </header>
        <div className="grid place-items-center py-24 text-sm font-semibold text-muted">
          Loading your plan…
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6">
        <h1 className="font-serif text-4xl leading-none">Plan</h1>
        <p className="mt-2 text-sm text-muted">
          Capture what needs doing, then give it 25 uninterrupted minutes. Completed focus sessions
          count toward your dashboard streak.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-coral px-6 py-4"
        >
          <p className="text-sm font-semibold text-ink">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-cream"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid items-start gap-6 min-[980px]:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0">
          <form
            onSubmit={(event) => void handleAdd(event)}
            className="mb-6 grid gap-3 rounded-[28px] bg-sage/60 p-5 sm:grid-cols-2"
            noValidate
          >
            {formError ? (
              <p
                role="alert"
                className="rounded-2xl bg-coral px-4 py-3 text-sm font-medium text-ink sm:col-span-2"
              >
                {formError}
              </p>
            ) : null}

            <label className="grid gap-1.5 sm:col-span-2">
              <span className={fieldLabel}>Task *</span>
              <input
                className={inputClass}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Finish the DSA revision sheet"
                required
              />
            </label>

            <label className="grid gap-1.5">
              <span className={fieldLabel}>Priority</span>
              <select
                className={inputClass}
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as TaskPriority })
                }
              >
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5">
              <span className={fieldLabel}>Due date</span>
              <input
                className={inputClass}
                type="date"
                value={form.due_on}
                onChange={(e) => setForm({ ...form, due_on: e.target.value })}
              />
            </label>

            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" disabled={adding}>
                {adding ? "Adding…" : "Add task"}
              </Button>
            </div>
          </form>

          {groups.length === 0 ? (
            <div className="grid place-items-center rounded-[28px] bg-white p-10 text-center">
              <span className="block h-11 w-11 rounded-[14px] bg-sage" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-bold">No tasks yet</h2>
              <p className="mt-2 max-w-sm text-sm leading-normal text-muted">
                Add your first task above, then use the Pomodoro timer to give it 25 focused
                minutes.
              </p>
            </div>
          ) : (
            <div className="grid gap-5">
              {groups.map((group) =>
                group.id === "done" ? (
                  <details key={group.id} className="rounded-[28px] bg-white p-5">
                    <summary className="cursor-pointer text-sm font-semibold text-muted">
                      Completed ({group.tasks.length})
                    </summary>
                    <ul className="mt-3 grid gap-2">
                      {group.tasks.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          todayISO={todayISO}
                          focusing={false}
                          onToggle={() => toggleTask(task.id)}
                          onFocus={() => timer.focusTask(task.id)}
                          onEdit={() => setEditing(task)}
                          onDelete={() => setDeletingId(task.id)}
                        />
                      ))}
                    </ul>
                  </details>
                ) : (
                  <section key={group.id} aria-labelledby={`task-group-${group.id}`}>
                    <h2
                      id={`task-group-${group.id}`}
                      className="mb-2 flex items-center gap-2 font-serif text-2xl"
                    >
                      {group.label}
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-muted">
                        {group.tasks.length}
                      </span>
                    </h2>
                    <ul className="grid gap-2">
                      {group.tasks.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          todayISO={todayISO}
                          focusing={
                            timer.running &&
                            timer.mode === "focus" &&
                            timer.selectedTaskId === task.id
                          }
                          onToggle={() => toggleTask(task.id)}
                          onFocus={() => timer.focusTask(task.id)}
                          onEdit={() => setEditing(task)}
                          onDelete={() => setDeletingId(task.id)}
                        />
                      ))}
                    </ul>
                  </section>
                ),
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 min-[980px]:sticky min-[980px]:top-6">
          <PomodoroCard
            timer={timer}
            tasks={activeTasks}
            todaySessions={totals.sessions}
            todayMinutes={totals.minutes}
          />
        </div>
      </div>

      {editing ? (
        <TaskEditModal
          task={editing}
          onSave={(patch) => updateTask(editing.id, patch)}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {deletingId ? (
        <ConfirmDialog
          title="Delete task"
          message={`${
            deletingTask ? `“${deletingTask.title}”` : "This task"
          } will be removed. Focus sessions already logged stay in your history. This cannot be undone.`}
          onConfirm={() => {
            removeTask(deletingId);
            setDeletingId(null);
          }}
          onClose={() => setDeletingId(null)}
        />
      ) : null}
    </div>
  );
}
