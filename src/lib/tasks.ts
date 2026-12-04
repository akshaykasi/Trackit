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
