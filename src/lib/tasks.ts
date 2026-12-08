/**
 * To-do ordering and grouping for the Plan page. Pure — unit-testable.
 * Dates are local calendar days (YYYY-MM-DD strings).
 */

import type { TaskPriority } from "../types";

export type TaskUrgency = "overdue" | "today" | "upcoming" | "none";
export type TaskGroupId = TaskUrgency | "done";

export interface TaskLike {
  completed: boolean;
  priority: TaskPriority;
  due_on: string | null;
  created_at: string;
  completed_at: string | null;
}

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

const URGENCY_RANK: Record<TaskUrgency, number> = {
  overdue: 0,
  today: 1,
  upcoming: 2,
  none: 3,
};

const GROUP_LABELS: Record<TaskGroupId, string> = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  none: "No due date",
  done: "Completed",
};

const GROUP_ORDER: TaskGroupId[] = ["overdue", "today", "upcoming", "none", "done"];

export function taskUrgency(dueOn: string | null, todayISO: string): TaskUrgency {
  if (!dueOn) return "none";
  if (dueOn < todayISO) return "overdue";
  if (dueOn === todayISO) return "today";
  return "upcoming";
}

/**
 * Active tasks first: overdue → today → upcoming → no due date. Within a
 * bucket, higher priority wins, then the earlier due date, then newest.
 * Completed tasks go last, most recently completed first.
 */
export function sortTasks<T extends TaskLike>(tasks: T[], todayISO: string): T[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;

    if (a.completed) {
      const aDone = a.completed_at ?? a.created_at;
      const bDone = b.completed_at ?? b.created_at;
      return aDone < bDone ? 1 : aDone > bDone ? -1 : 0;
    }

    const urgency =
      URGENCY_RANK[taskUrgency(a.due_on, todayISO)] -
      URGENCY_RANK[taskUrgency(b.due_on, todayISO)];
    if (urgency !== 0) return urgency;

    const priority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (priority !== 0) return priority;

    if (a.due_on && b.due_on && a.due_on !== b.due_on) {
      return a.due_on < b.due_on ? -1 : 1;
    }

    return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0;
  });
}

export interface TaskGroup<T> {
  id: TaskGroupId;
  label: string;
  tasks: T[];
}

/** Non-empty groups in display order, each internally sorted. */
export function groupTasks<T extends TaskLike>(tasks: T[], todayISO: string): TaskGroup<T>[] {
  const sorted = sortTasks(tasks, todayISO);
  return GROUP_ORDER.map((id) => ({
    id,
    label: GROUP_LABELS[id],
    tasks: sorted.filter((task) =>
      id === "done"
        ? task.completed
        : !task.completed && taskUrgency(task.due_on, todayISO) === id,
    ),
  })).filter((group) => group.tasks.length > 0);
}

/* ---------------------------------------------------------------------------
   Filtering + search for the Plan page.
--------------------------------------------------------------------------- */

export type TaskFilter = "all" | TaskUrgency | "done";

export const TASK_FILTERS: { id: TaskFilter; label: string }[] = [
  { id: "all", label: "All open" },
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "none", label: "No date" },
  { id: "done", label: "Completed" },
];

export interface SearchableTaskLike extends TaskLike {
  title: string;
  notes: string | null;
}

/** Tasks matching a status filter and an optional title/notes search. */
export function filterTasks<T extends SearchableTaskLike>(
  tasks: T[],
  filter: TaskFilter,
  todayISO: string,
  query = "",
): T[] {
  const needle = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (needle) {
      const haystack = `${task.title} ${task.notes ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }

    if (filter === "done") return task.completed;
    if (task.completed) return false;
    if (filter === "all") return true;
    return taskUrgency(task.due_on, todayISO) === filter;
  });
}

export type TaskFilterCounts = Record<TaskFilter, number>;

/** Counts shown on the filter pills (the search query does not affect them). */
export function taskFilterCounts(tasks: TaskLike[], todayISO: string): TaskFilterCounts {
  const counts: TaskFilterCounts = {
    all: 0,
    overdue: 0,
    today: 0,
    upcoming: 0,
    none: 0,
    done: 0,
  };

  for (const task of tasks) {
    if (task.completed) {
      counts.done += 1;
      continue;
    }
    counts.all += 1;
    counts[taskUrgency(task.due_on, todayISO)] += 1;
  }

  return counts;
}
