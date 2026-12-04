import { describe, expect, it } from "vitest";
import { groupTasks, sortTasks, taskUrgency, type TaskLike } from "./tasks";

function task(id: string, patch: Partial<TaskLike> = {}): TaskLike & { id: string } {
  return {
    id,
    completed: false,
    priority: "medium",
    due_on: null,
    created_at: "2026-12-01T09:00:00Z",
    completed_at: null,
    ...patch,
  };
}

describe("taskUrgency", () => {
  it("classifies due dates against today", () => {
    expect(taskUrgency("2026-12-03", "2026-12-04")).toBe("overdue");
    expect(taskUrgency("2026-12-04", "2026-12-04")).toBe("today");
    expect(taskUrgency("2026-12-05", "2026-12-04")).toBe("upcoming");
    expect(taskUrgency(null, "2026-12-04")).toBe("none");
  });
});

describe("sortTasks", () => {
  it("orders active tasks by urgency, then priority, then due date", () => {
    const sorted = sortTasks(
      [
        task("someday-high", { priority: "high" }),
        task("upcoming-low", { priority: "low", due_on: "2026-12-10" }),
        task("today-medium", { due_on: "2026-12-04" }),
        task("overdue-medium", { due_on: "2026-12-02" }),
        task("upcoming-high", { priority: "high", due_on: "2026-12-09" }),
        task("today-high", { priority: "high", due_on: "2026-12-04" }),
      ],
      "2026-12-04",
    );
    expect(sorted.map((t) => t.id)).toEqual([
      "overdue-medium",
      "today-high",
      "today-medium",
      "upcoming-high",
      "upcoming-low",
      "someday-high",
    ]);
  });

  it("puts completed tasks last, newest completion first", () => {
    const sorted = sortTasks(
      [
        task("active", { due_on: "2026-12-06" }),
        task("done-old", { completed: true, completed_at: "2026-12-01T10:00:00Z" }),
        task("done-new", { completed: true, completed_at: "2026-12-04T10:00:00Z" }),
      ],
      "2026-12-04",
    );
    expect(sorted.map((t) => t.id)).toEqual(["active", "done-new", "done-old"]);
  });
});

describe("groupTasks", () => {
  it("groups in overdue → today → upcoming → no due date → done order", () => {
    const groups = groupTasks(
      [
        task("done", { completed: true, completed_at: "2026-12-04T10:00:00Z" }),
        task("none"),
        task("upcoming", { due_on: "2026-12-09" }),
        task("today", { due_on: "2026-12-04" }),
        task("overdue", { due_on: "2026-12-01" }),
      ],
      "2026-12-04",
    );
    expect(groups.map((g) => g.id)).toEqual(["overdue", "today", "upcoming", "none", "done"]);
    expect(groups.map((g) => g.tasks.map((t) => t.id))).toEqual([
      ["overdue"],
      ["today"],
      ["upcoming"],
      ["none"],
      ["done"],
    ]);
  });

  it("omits empty groups", () => {
    const groups = groupTasks([task("only-today", { due_on: "2026-12-04" })], "2026-12-04");
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe("today");
  });
});
