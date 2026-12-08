import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./useAuth";
import { requireSupabase } from "../lib/supabase";
import { logActivity } from "../lib/activity";
import type { FocusSession, Task, TaskPriority } from "../types";

export interface NewTaskInput {
  title: string;
  notes: string | null;
  priority: TaskPriority;
  due_on: string | null;
}

export interface TaskPatch {
  title?: string;
  notes?: string | null;
  priority?: TaskPriority;
  due_on?: string | null;
}

export type WriteResult = { ok: true } | { ok: false; error: string };

/** Focus-session window loaded for the Plan page (today's totals only need a day). */
const SESSION_WINDOW_DAYS = 30;

/** Student's tasks + recent Pomodoro focus sessions. */
export function usePlan() {
  const { session } = useAuth();
  const uid = session?.user.id ?? null;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!uid) return null;
    const client = requireSupabase();
    const since = new Date(Date.now() - SESSION_WINDOW_DAYS * 86400000).toISOString();
    const [tasksRes, sessionsRes] = await Promise.all([
      client
        .from("tasks")
        .select("*")
        .eq("student_id", uid)
        .order("created_at", { ascending: false }),
      client
        .from("focus_sessions")
        .select("*")
        .eq("student_id", uid)
        .gte("completed_at", since)
        .order("completed_at", { ascending: false }),
    ]);
    const firstError = tasksRes.error ?? sessionsRes.error;
    if (firstError) return { error: firstError.message as string };
    return {
      tasks: (tasksRes.data as Task[]) ?? [],
      sessions: (sessionsRes.data as FocusSession[]) ?? [],
    };
  }, [uid]);

  const settle = useCallback(
    (result: { error: string } | { tasks: Task[]; sessions: FocusSession[] }) => {
      if ("error" in result) {
        setError(result.error);
        setTasks([]);
        setSessions([]);
      } else {
        setError(null);
        setTasks(result.tasks);
        setSessions(result.sessions);
      }
      setLoading(false);
    },
    [],
  );

  const retry = useCallback(async () => {
    const result = await fetchAll();
    if (result) settle(result);
  }, [fetchAll, settle]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchAll();
      if (cancelled || !result) return;
      settle(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAll, settle]);

  const addTask = useCallback(
    async (input: NewTaskInput): Promise<WriteResult> => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const { data, error: err } = await requireSupabase()
        .from("tasks")
        .insert({
          student_id: uid,
          title: input.title,
          notes: input.notes,
          priority: input.priority,
          due_on: input.due_on,
          completed: false,
          completed_at: null,
        })
        .select()
        .single();
      if (err || !data) {
        return { ok: false, error: err?.message ?? "Could not add the task." };
      }
      setTasks((prev) => [data as Task, ...prev]);
      void logActivity(uid, "task_added");
      return { ok: true };
    },
    [uid],
  );

  const updateTask = useCallback(
    (id: string, patch: TaskPatch): WriteResult => {
      const before = tasks.find((t) => t.id === id);
      if (!before) return { ok: false, error: "Task not found." };
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

      void (async () => {
        const { error: err } = await requireSupabase().from("tasks").update(patch).eq("id", id);
        if (err) {
          setTasks((prev) => prev.map((t) => (t.id === id ? before : t)));
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [tasks],
  );

  const toggleTask = useCallback(
    (id: string): WriteResult => {
      const before = tasks.find((t) => t.id === id);
      if (!before) return { ok: false, error: "Task not found." };
      const patch: Partial<Task> = before.completed
        ? { completed: false, completed_at: null }
        : { completed: true, completed_at: new Date().toISOString() };
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));

      void (async () => {
        const { error: err } = await requireSupabase().from("tasks").update(patch).eq("id", id);
        if (err) {
          setTasks((prev) => prev.map((t) => (t.id === id ? before : t)));
          setError(err.message);
        } else if (uid && patch.completed) {
          void logActivity(uid, "task_done");
        }
      })();
      return { ok: true };
    },
    [tasks, uid],
  );

  const removeTask = useCallback(
    (id: string): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const before = tasks;
      setTasks((prev) => prev.filter((t) => t.id !== id));

      void (async () => {
        const { error: err } = await requireSupabase()
          .from("tasks")
          .delete()
          .eq("id", id)
          .eq("student_id", uid);
        if (err) {
          setTasks(before);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [tasks, uid],
  );

  /** Bulk-remove completed tasks. Focus sessions stay, just unlinked. */
  const clearCompletedTasks = useCallback((): WriteResult => {
    if (!uid) return { ok: false, error: "You are not signed in." };
    const before = tasks;
    if (!tasks.some((task) => task.completed)) return { ok: true };
    setTasks((prev) => prev.filter((task) => !task.completed));

    void (async () => {
      const { error: err } = await requireSupabase()
        .from("tasks")
        .delete()
        .eq("student_id", uid)
        .eq("completed", true);
      if (err) {
        setTasks(before);
        setError(err.message);
      }
    })();
    return { ok: true };
  }, [tasks, uid]);

  /** Called by the timer when a focus session finishes (25 minutes). */
  const logFocusSession = useCallback(
    (taskId: string | null, durationSeconds: number) => {
      if (!uid) return;
      const optimistic: FocusSession = {
        id: `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        student_id: uid,
        task_id: taskId,
        duration_seconds: durationSeconds,
        completed_at: new Date().toISOString(),
      };
      setSessions((prev) => [optimistic, ...prev]);

      void (async () => {
        const { data, error: err } = await requireSupabase()
          .from("focus_sessions")
          .insert({ student_id: uid, task_id: taskId, duration_seconds: durationSeconds })
          .select()
          .single();
        if (err || !data) {
          setSessions((prev) => prev.filter((s) => s.id !== optimistic.id));
          setError(err?.message ?? "Could not save the focus session.");
          return;
        }
        setSessions((prev) =>
          prev.map((s) => (s.id === optimistic.id ? (data as FocusSession) : s)),
        );
        void logActivity(uid, "focus_session");
      })();
    },
    [uid],
  );

  return {
    tasks,
    sessions,
    loading,
    error,
    setError,
    retry,
    addTask,
    updateTask,
    toggleTask,
    removeTask,
    clearCompletedTasks,
    logFocusSession,
  };
}
