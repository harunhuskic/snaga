import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudFetch, getCloudClient } from "./cloud";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// A stalled remote transport only settles when the supplied signal aborts.
const stalledFetch: typeof fetch = async (_input, init) => {
  const signal = init!.signal!;
  if (signal.aborted) throw signal.reason;
  // ES2022 is the configured target; Promise.withResolvers is not available.
  return new Promise<Response>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
};

describe("shared cloud transport", () => {
  it("preserves cancellation supplied by a caller", async () => {
    vi.stubGlobal("fetch", stalledFetch);
    const controller = new AbortController();
    const pending = cloudFetch(
      "https://project.supabase.co/rest/v1/journal_records",
      { signal: controller.signal },
    );
    controller.abort(new DOMException("Cancelled by caller", "AbortError"));
    await expect(pending).rejects.toThrow("Cancelled by caller");
  });

  it("preserves cancellation embedded in a Request object", async () => {
    vi.stubGlobal("fetch", stalledFetch);
    const controller = new AbortController();
    const pending = cloudFetch(
      new Request("https://project.supabase.co/rest/v1/journal_records", {
        signal: controller.signal,
      }),
    );
    controller.abort(new DOMException("Cancelled request", "AbortError"));
    await expect(pending).rejects.toThrow("Cancelled request");
  });

  it("rejects a stalled response when the platform deadline expires", async () => {
    vi.stubGlobal("fetch", stalledFetch);
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    const pending = cloudFetch(
      "https://project.supabase.co/rest/v1/journal_records",
    );
    deadline.abort(
      new DOMException("Request deadline exceeded", "TimeoutError"),
    );
    await expect(pending).rejects.toThrow("Request deadline exceeded");
  });

  it("returns no client without public configuration and reuses one client once configured", () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    expect(getCloudClient()).toBeNull();
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "public-test-key");
    const first = getCloudClient();
    expect(first).not.toBeNull();
    expect(getCloudClient()).toBe(first);
  });
});
