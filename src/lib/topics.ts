import { topicsFor } from "./tracks";
import type {
  CustomTopic,
  CustomTopicProgress,
  HiddenTopic,
  PrepTrack,
  TopicProgress,
} from "../types";

/**
 * A topic as shown in the UI. Default topics keep their curriculum array index
 * because that is the stable key used by topic_progress; custom topics use the
 * custom_topics UUID instead.
 */
export type ResolvedTopic =
  | { key: string; name: string; kind: "default"; index: number }
  | { key: string; name: string; kind: "custom"; id: string };

/** Visible default topics + this track's custom topics, in display order. */
export function resolveTrackTopics(
  track: PrepTrack,
  customTopics: CustomTopic[],
  hiddenTopics: HiddenTopic[],
): ResolvedTopic[] {
  const hidden = new Set(
    hiddenTopics.filter((topic) => topic.track === track).map((topic) => topic.topic_index),
  );

  const defaults: ResolvedTopic[] = topicsFor(track)
    .map((name, index) => ({
      key: `default:${index}`,
      name,
      kind: "default" as const,
      index,
    }))
    .filter((topic) => !hidden.has(topic.index));

  const custom: ResolvedTopic[] = customTopics
    .filter((topic) => topic.track === track)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name))
    .map((topic) => ({
      key: `custom:${topic.id}`,
      name: topic.name,
      kind: "custom" as const,
      id: topic.id,
    }));

  return [...defaults, ...custom];
}

export interface TrackTopicStats {
  total: number;
  done: number;
}

/** Completion counts across visible default and custom topics for one track. */
export function trackTopicStats(
  track: PrepTrack,
  progress: TopicProgress[],
  customTopics: CustomTopic[],
  hiddenTopics: HiddenTopic[],
  customProgress: CustomTopicProgress[],
): TrackTopicStats {
  const topics = resolveTrackTopics(track, customTopics, hiddenTopics);
  const doneDefaults = new Set(
    progress.filter((row) => row.track === track).map((row) => row.topic_index),
  );
  const doneCustom = new Set(customProgress.map((row) => row.topic_id));

  let done = 0;
  for (const topic of topics) {
    if (topic.kind === "default" ? doneDefaults.has(topic.index) : doneCustom.has(topic.id)) {
      done += 1;
    }
  }

  return { total: topics.length, done };
}
