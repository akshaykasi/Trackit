import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./useAuth";
import { requireSupabase } from "../lib/supabase";
import { logActivity } from "../lib/activity";
import { nextReviseDue } from "../lib/spacedRep";
import { topicsFor } from "../lib/tracks";
import type {
  CustomTopic,
  CustomTopicProgress,
  Difficulty,
  HiddenTopic,
  PrepItem,
  PrepItemStatus,
  PrepTrack,
  TopicProgress,
} from "../types";

export interface NewPrepItemInput {
  track: PrepTrack;
  topic: string;
  title: string;
  difficulty: Difficulty;
}

export type WriteResult = { ok: true } | { ok: false; error: string };

interface PrepData {
  items: PrepItem[];
  progress: TopicProgress[];
  customTopics: CustomTopic[];
  hiddenTopics: HiddenTopic[];
  customProgress: CustomTopicProgress[];
  customizationReady: boolean;
}

function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

/**
 * Prep items (problem log), default-topic progress and per-student topic
 * customisation (extra topics + hidden defaults). Revision ladder: solving
 * sets revise_due = today+1; each "Revised" action reschedules to +3/+7/+14;
 * after the 4th pass the item is exam-ready.
 */
export function usePrep() {
  const { session } = useAuth();
  const uid = session?.user.id ?? null;
  const [items, setItems] = useState<PrepItem[]>([]);
  const [progress, setProgress] = useState<TopicProgress[]>([]);
  const [customTopics, setCustomTopics] = useState<CustomTopic[]>([]);
  const [hiddenTopics, setHiddenTopics] = useState<HiddenTopic[]>([]);
  const [customProgress, setCustomProgress] = useState<CustomTopicProgress[]>([]);
  const [customizationReady, setCustomizationReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!uid) return null;
    const client = requireSupabase();
    const [itemsRes, progressRes, customRes, hiddenRes, customProgressRes] = await Promise.all([
      client.from("prep_items").select("*").eq("student_id", uid).order("created_at", { ascending: false }),
      client.from("topic_progress").select("*").eq("student_id", uid),
      client
        .from("custom_topics")
        .select("*")
        .eq("student_id", uid)
        .order("created_at", { ascending: true }),
      client.from("hidden_topics").select("*").eq("student_id", uid),
      client.from("custom_topic_progress").select("*").eq("student_id", uid),
    ]);

    const firstError = itemsRes.error ?? progressRes.error;
    if (firstError) return { error: firstError.message as string };

    // The topic customisation tables arrive in migration 0004. Until that is
    // applied, keep the page usable with the default curriculum instead of
    // failing the whole prep/dashboard fetch.
    const customizationError = customRes.error ?? hiddenRes.error ?? customProgressRes.error;

    return {
      items: (itemsRes.data as PrepItem[]) ?? [],
      progress: (progressRes.data as TopicProgress[]) ?? [],
      customTopics: (customRes.data as CustomTopic[]) ?? [],
      hiddenTopics: (hiddenRes.data as HiddenTopic[]) ?? [],
      customProgress: (customProgressRes.data as CustomTopicProgress[]) ?? [],
      customizationReady: !customizationError,
    };
  }, [uid]);

  const settle = useCallback((result: { error: string } | PrepData) => {
    if ("error" in result) {
      setError(result.error);
      setItems([]);
      setProgress([]);
      setCustomTopics([]);
      setHiddenTopics([]);
      setCustomProgress([]);
      setCustomizationReady(false);
    } else {
      setError(null);
      setItems(result.items);
      setProgress(result.progress);
      setCustomTopics(result.customTopics);
      setHiddenTopics(result.hiddenTopics);
      setCustomProgress(result.customProgress);
      setCustomizationReady(result.customizationReady);
    }
    setLoading(false);
  }, []);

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

  const addItem = useCallback(
    async (input: NewPrepItemInput): Promise<WriteResult> => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const { data, error: err } = await requireSupabase()
        .from("prep_items")
        .insert({
          student_id: uid,
          track: input.track,
          topic: input.topic,
          title: input.title,
          difficulty: input.difficulty,
          status: "todo",
          revise_due: null,
          n_revisions: 0,
          solved_on: null,
        })
        .select()
        .single();
      if (err || !data) {
        return { ok: false, error: err?.message ?? "Could not log the problem." };
      }
      setItems((prev) => [data as PrepItem, ...prev]);
      void logActivity(uid, "problem_added");
      return { ok: true };
    },
    [uid],
  );

  /** todo ↔ done. Solving starts the revision ladder (+1 day). */
  const setStatus = useCallback(
    (id: string, status: PrepItemStatus): WriteResult => {
      const before = items.find((i) => i.id === id);
      if (!before) return { ok: false, error: "Problem not found." };
      const patch: Partial<PrepItem> =
        status === "done"
          ? { status, solved_on: today(), revise_due: nextReviseDue(before.n_revisions, today()) }
          : { status, solved_on: null, revise_due: null };
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));

      void (async () => {
        const { error: err } = await requireSupabase().from("prep_items").update(patch).eq("id", id);
        if (err) {
          setItems((prev) => prev.map((i) => (i.id === id ? before : i)));
          setError(err.message);
        } else if (uid) {
          void logActivity(uid, status === "done" ? "problem_solved" : "problem_reopened");
        }
      })();
      return { ok: true };
    },
    [items, uid],
  );

  /** "Revised" action: advance the ladder, reschedule or finish it. */
  const markRevised = useCallback(
    (id: string): WriteResult => {
      const before = items.find((i) => i.id === id);
      if (!before) return { ok: false, error: "Problem not found." };
      const n = before.n_revisions + 1;
      const patch: Partial<PrepItem> = { n_revisions: n, revise_due: nextReviseDue(n, today()) };
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));

      void (async () => {
        const { error: err } = await requireSupabase().from("prep_items").update(patch).eq("id", id);
        if (err) {
          setItems((prev) => prev.map((i) => (i.id === id ? before : i)));
          setError(err.message);
        } else if (uid) {
          void logActivity(uid, "revised");
        }
      })();
      return { ok: true };
    },
    [items, uid],
  );

  const removeItem = useCallback(
    (id: string): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const before = items;
      setItems((prev) => prev.filter((i) => i.id !== id));

      void (async () => {
        const { error: err } = await requireSupabase().from("prep_items").delete().eq("id", id);
        if (err) {
          setItems(before);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [items, uid],
  );

  /** Toggle a default topic checkbox: insert or delete the topic_progress row. */
  const toggleTopic = useCallback(
    (track: PrepTrack, topicIndex: number): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const existing = progress.some(
        (p) => p.track === track && p.topic_index === topicIndex,
      );
      if (existing) {
        const before = progress;
        setProgress((prev) => prev.filter((p) => !(p.track === track && p.topic_index === topicIndex)));
        void (async () => {
          const { error: err } = await requireSupabase()
            .from("topic_progress")
            .delete()
            .eq("student_id", uid)
            .eq("track", track)
            .eq("topic_index", topicIndex);
          if (err) {
            setProgress(before);
            setError(err.message);
          }
        })();
      } else {
        const row: TopicProgress = { student_id: uid, track, topic_index: topicIndex };
        setProgress((prev) => [...prev, row]);
        void (async () => {
          const { error: err } = await requireSupabase()
            .from("topic_progress")
            .insert(row)
            .select()
            .single();
          if (err) {
            setProgress((prev) => prev.filter((p) => p !== row));
            setError(err.message);
          } else if (uid) {
            void logActivity(uid, "topic_done");
          }
        })();
      }
      return { ok: true };
    },
    [progress, uid],
  );

  /** Toggle a custom topic's completion row. */
  const toggleCustomTopic = useCallback(
    (topicId: string): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const existing = customProgress.some((p) => p.topic_id === topicId);
      if (existing) {
        const before = customProgress;
        setCustomProgress((prev) => prev.filter((p) => p.topic_id !== topicId));
        void (async () => {
          const { error: err } = await requireSupabase()
            .from("custom_topic_progress")
            .delete()
            .eq("student_id", uid)
            .eq("topic_id", topicId);
          if (err) {
            setCustomProgress(before);
            setError(err.message);
          }
        })();
      } else {
        const row: CustomTopicProgress = { student_id: uid, topic_id: topicId };
        setCustomProgress((prev) => [...prev, row]);
        void (async () => {
          const { error: err } = await requireSupabase()
            .from("custom_topic_progress")
            .insert(row);
          if (err) {
            setCustomProgress((prev) => prev.filter((p) => p !== row));
            setError(err.message);
          } else {
            void logActivity(uid, "topic_done");
          }
        })();
      }
      return { ok: true };
    },
    [customProgress, uid],
  );

  /** Add an extra topic to a track. Names are unique per student + track. */
  const addCustomTopic = useCallback(
    async (track: PrepTrack, name: string): Promise<WriteResult> => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const clean = name.trim().replace(/\s+/g, " ");
      if (!clean) return { ok: false, error: "Give the topic a name." };
      if (clean.length > 60) return { ok: false, error: "Keep the topic name under 60 characters." };

      const lower = clean.toLowerCase();
      if (topicsFor(track).some((topic) => topic.toLowerCase() === lower)) {
        return { ok: false, error: "That is already a default topic. Restore it from hidden topics if needed." };
      }
      if (customTopics.some((topic) => topic.track === track && topic.name.toLowerCase() === lower)) {
        return { ok: false, error: "That topic already exists." };
      }

      const { data, error: err } = await requireSupabase()
        .from("custom_topics")
        .insert({ student_id: uid, track, name: clean })
        .select()
        .single();
      if (err || !data) {
        return { ok: false, error: err?.message ?? "Could not add the topic." };
      }
      setCustomTopics((prev) => [...prev, data as CustomTopic]);
      return { ok: true };
    },
    [customTopics, uid],
  );

  /** Remove a custom topic and its completion row (DB cascade also covers it). */
  const removeCustomTopic = useCallback(
    (topicId: string): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const beforeTopics = customTopics;
      const beforeProgress = customProgress;
      setCustomTopics((prev) => prev.filter((topic) => topic.id !== topicId));
      setCustomProgress((prev) => prev.filter((row) => row.topic_id !== topicId));

      void (async () => {
        const { error: err } = await requireSupabase()
          .from("custom_topics")
          .delete()
          .eq("id", topicId)
          .eq("student_id", uid);
        if (err) {
          setCustomTopics(beforeTopics);
          setCustomProgress(beforeProgress);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [customProgress, customTopics, uid],
  );

  /** Hide a default topic without deleting its existing progress row. */
  const hideDefaultTopic = useCallback(
    (track: PrepTrack, topicIndex: number): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const before = hiddenTopics;
      const row: HiddenTopic = { student_id: uid, track, topic_index: topicIndex };
      setHiddenTopics((prev) =>
        prev.some((topic) => topic.track === track && topic.topic_index === topicIndex)
          ? prev
          : [...prev, row],
      );

      void (async () => {
        const { error: err } = await requireSupabase().from("hidden_topics").insert(row);
        if (err) {
          setHiddenTopics(before);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [hiddenTopics, uid],
  );

  const restoreDefaultTopic = useCallback(
    (track: PrepTrack, topicIndex: number): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const before = hiddenTopics;
      setHiddenTopics((prev) =>
        prev.filter((topic) => !(topic.track === track && topic.topic_index === topicIndex)),
      );

      void (async () => {
        const { error: err } = await requireSupabase()
          .from("hidden_topics")
          .delete()
          .eq("student_id", uid)
          .eq("track", track)
          .eq("topic_index", topicIndex);
        if (err) {
          setHiddenTopics(before);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [hiddenTopics, uid],
  );

  const restoreAllDefaultTopics = useCallback(
    (track: PrepTrack): WriteResult => {
      if (!uid) return { ok: false, error: "You are not signed in." };
      const before = hiddenTopics;
      setHiddenTopics((prev) => prev.filter((topic) => topic.track !== track));

      void (async () => {
        const { error: err } = await requireSupabase()
          .from("hidden_topics")
          .delete()
          .eq("student_id", uid)
          .eq("track", track);
        if (err) {
          setHiddenTopics(before);
          setError(err.message);
        }
      })();
      return { ok: true };
    },
    [hiddenTopics, uid],
  );

  return {
    items,
    progress,
    customTopics,
    hiddenTopics,
    customProgress,
    customizationReady,
    loading,
    error,
    setError,
    retry,
    addItem,
    setStatus,
    markRevised,
    removeItem,
    toggleTopic,
    toggleCustomTopic,
    addCustomTopic,
    removeCustomTopic,
    hideDefaultTopic,
    restoreDefaultTopic,
    restoreAllDefaultTopics,
  };
}
