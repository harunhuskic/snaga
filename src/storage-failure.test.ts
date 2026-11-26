import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDB } from "idb";
import { createStore } from "./store";

vi.mock("idb", () => ({ openDB: vi.fn() }));
const entry = { id: "weight", date: "2026-11-26", weight: 80, waist: null };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("window", { setInterval, addEventListener: vi.fn() });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("unreadable journals fail closed", () => {
  it("does not offer an empty writable journal when IndexedDB cannot open", async () => {
    vi.mocked(openDB).mockRejectedValue(
      new DOMException("Storage blocked", "SecurityError"),
    );
    const store = createStore();
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    expect(store.getSnapshot().storageFailed).toBe(true);
    expect(store.getSnapshot().error).toContain("Storage blocked");
    await expect(
      store.getSnapshot().save("measurement", entry),
    ).rejects.toThrow("not ready");
    expect(store.getSnapshot().state.measurements).toEqual([]);
  });

  it("keeps a failed read locked even if the next read would succeed", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("Existing journal could not be read"))
      .mockResolvedValue([]);
    vi.mocked(openDB).mockResolvedValue({ getAllFromIndex: read } as never);
    const store = createStore();
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    expect(store.getSnapshot().storageFailed).toBe(true);
    await expect(
      store.getSnapshot().save("measurement", entry),
    ).rejects.toThrow("not ready");
    expect(store.getSnapshot().storageFailed).toBe(true);
    expect(store.getSnapshot().state.profile).toBeNull();
  });

  it("does not classify a cloud configuration error as a browser storage failure", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "invalid-project-url");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "public-test-key");
    vi.mocked(openDB).mockResolvedValue({
      getAllFromIndex: vi.fn().mockResolvedValue([]),
    } as never);
    const store = createStore();
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    expect(store.getSnapshot().error).not.toBeNull();
    expect(store.getSnapshot().storageFailed).toBe(false);
  });
});
