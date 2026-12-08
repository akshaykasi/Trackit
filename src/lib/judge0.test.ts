import { describe, expect, it } from "vitest";
import { interpretJudge0Result } from "./judge0";

describe("interpretJudge0Result", () => {
  it("keeps stdout for an accepted run", () => {
    const result = interpretJudge0Result({
      stdout: "Hello, Java!\n",
      stderr: null,
      compile_output: null,
      message: null,
      time: "0.035",
      memory: 12352,
      status: { id: 3, description: "Accepted" },
    });

    expect(result).toMatchObject({
      kind: "success",
      status: "Accepted",
      stdout: "Hello, Java!\n",
      time: "0.035",
      memory: 12352,
    });
  });

  it("flags compiler output as a compile error", () => {
    const result = interpretJudge0Result({
      compile_output: "Main.java:1: error: ';' expected\n",
      status: { id: 6, description: "Compilation Error" },
    });

    expect(result.kind).toBe("compile_error");
    expect(result.compileOutput).toContain("';' expected");
  });

  it("flags runtime statuses and keeps stderr", () => {
    const result = interpretJudge0Result({
      stderr: "Exception in thread \"main\" java.lang.ArithmeticException\n",
      status: { id: 11, description: "Runtime Error (NZEC)" },
    });

    expect(result.kind).toBe("runtime_error");
    expect(result.stderr).toContain("ArithmeticException");
  });

  it("detects time limits", () => {
    const result = interpretJudge0Result({
      status: { id: 5, description: "Time Limit Exceeded" },
    });
    expect(result.kind).toBe("time_limit");
  });

  it("falls back safely when the payload is incomplete", () => {
    const result = interpretJudge0Result({});
    expect(result).toMatchObject({
      kind: "error",
      status: "Unknown",
      stdout: "",
      stderr: "",
      compileOutput: "",
      message: "",
    });
  });
});
