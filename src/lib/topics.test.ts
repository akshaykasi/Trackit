import { describe, expect, it } from "vitest";
import { resolveTrackTopics, trackTopicStats } from "./topics";
import { topicsFor } from "./tracks";
import type {
  CustomTopic,
  CustomTopicProgress,
  HiddenTopic,
  PrepTrack,
  TopicProgress,
} from "../types";

function customTopic(
  id: string,
  name: string,
  createdAt = "2026-12-01T09:00:00Z",
  track: PrepTrack = "java",
): CustomTopic {
  return {
    id,
    student_id: "student-1",
    track,
    name,
    created_at: createdAt,
  };
}

function hiddenTopic(track: PrepTrack, topicIndex: number): HiddenTopic {
  return { student_id: "student-1", track, topic_index: topicIndex };
}

function defaultProgress(track: PrepTrack, topicIndex: number): TopicProgress {
  return { student_id: "student-1", track, topic_index: topicIndex };
}

function customProgress(topicId: string): CustomTopicProgress {
  return { student_id: "student-1", topic_id: topicId };
}

describe("resolveTrackTopics", () => {
  it("keeps the default curriculum keys and names", () => {
    const topics = resolveTrackTopics("java", [], []);
    expect(topics.map((topic) => topic.name)).toEqual(topicsFor("java"));
    expect(topics[0]).toMatchObject({ kind: "default", index: 0 });
    expect(topics[0]?.key).toBe("default:0");
  });

  it("removes hidden defaults and appends custom topics oldest-first", () => {
    const topics = resolveTrackTopics(
      "java",
      [
        customTopic("b", "Streams", "2026-12-02T09:00:00Z"),
        customTopic("a", "Records", "2026-12-01T09:00:00Z"),
      ],
      [hiddenTopic("java", 1)],
    );

    expect(topics.some((topic) => topic.kind === "default" && topic.index === 1)).toBe(false);
    expect(topics.slice(-2).map((topic) => topic.name)).toEqual(["Records", "Streams"]);
  });

  it("does not mix topics from other tracks", () => {
    const topics = resolveTrackTopics(
      "java",
      [
        customTopic("java-1", "Streams"),
        customTopic("dsa-1", "Tries", "2026-12-01T09:00:00Z", "dsa"),
      ],
      [hiddenTopic("dsa", 0)],
    );
    expect(topics.map((topic) => topic.name)).toContain("Streams");
    expect(topics.map((topic) => topic.name)).not.toContain("Tries");
    expect(topics[0]?.name).toBe("OOP Basics");
  });
});

describe("trackTopicStats", () => {
  it("counts visible defaults and custom topics only", () => {
    const stats = trackTopicStats(
      "java",
      [defaultProgress("java", 0), defaultProgress("java", 1)],
      [customTopic("custom-1", "Streams")],
      [hiddenTopic("java", 1)],
      [customProgress("custom-1")],
    );

    expect(stats.total).toBe(topicsFor("java").length); // 7 defaults - 1 hidden + 1 custom
    expect(stats.done).toBe(2); // default 0 + custom, hidden default 1 ignored
  });

  it("leaves other tracks on their static curriculum", () => {
    expect(trackTopicStats("dsa", [], [], [], [])).toEqual({
      total: topicsFor("dsa").length,
      done: 0,
    });
  });
});
