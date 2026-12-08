/**
 * Java execution through Judge0 CE. The browser posts directly to the public
 * judge (CORS is allowed), which compiles and runs the program server-side.
 */

export const JAVA_LANGUAGE_ID = 91;
export const JUDGE0_SUBMISSIONS_URL =
  "https://ce.judge0.com/submissions?base64_encoded=false&wait=true";

export const JAVA_STARTER_CODE = `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}
`;

export interface Judge0Status {
  id: number;
  description: string;
}

export interface Judge0Submission {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: Judge0Status | null;
}

export type JavaRunKind = "success" | "compile_error" | "runtime_error" | "time_limit" | "error";

export interface JavaRunResult {
  kind: JavaRunKind;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
  time: string | null;
  memory: number | null;
}

/** Turn a Judge0 payload into the shape the UI renders. Pure. */
export function interpretJudge0Result(payload: Judge0Submission): JavaRunResult {
  const statusId = payload.status?.id ?? 0;
  const compileOutput = payload.compile_output ?? "";
  const stderr = payload.stderr ?? "";
  let kind: JavaRunKind = "error";

  if (statusId === 3) {
    kind = "success";
  } else if (statusId === 5) {
    kind = "time_limit";
  } else if (statusId === 6 || compileOutput.trim().length > 0) {
    kind = "compile_error";
  } else if (statusId >= 7 && statusId <= 14) {
    kind = "runtime_error";
  }

  return {
    kind,
    status: payload.status?.description ?? "Unknown",
    stdout: payload.stdout ?? "",
    stderr,
    compileOutput,
    message: payload.message ?? "",
    time: payload.time ?? null,
    memory: payload.memory ?? null,
  };
}

function errorMessageFromBody(raw: string, httpStatus: number): string {
  try {
    const parsed = JSON.parse(raw) as { error?: string; message?: string };
    const detail = parsed.error ?? parsed.message;
    if (detail) return detail;
  } catch {
    // Fall through to the generic status message.
  }
  return `The judge returned HTTP ${httpStatus}. Try again in a moment.`;
}

/** Submit Java source to Judge0 CE and return its normalised result. */
export async function runJava(
  source: string,
  stdin: string,
  signal?: AbortSignal,
): Promise<JavaRunResult> {
  const response = await fetch(JUDGE0_SUBMISSIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      source_code: source,
      language_id: JAVA_LANGUAGE_ID,
      stdin,
    }),
    signal,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(errorMessageFromBody(body, response.status));
  }

  const payload = (await response.json()) as Judge0Submission;
  return interpretJudge0Result(payload);
}
