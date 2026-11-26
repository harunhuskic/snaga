import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EntityKind, EntityMap } from "./domain";
import { getCloudClient } from "./cloud";
import { createStore } from "./store";
import type { FitnessStore } from "./store";

vi.mock("./cloud", () => ({ getCloudClient: vi.fn() }));
const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
const weight = (value: number, id = "weight") => ({
  id,
  date: "2026-11-26",
  weight: value,
  waist: null,
});
const deferred = <T = void>() => {
  // ES2022 is the app's configured runtime target (no Promise.withResolvers).
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
type Remote = {
  kind: EntityKind;
  id: string;
  data: EntityMap[EntityKind] | null;
  revision: number;
};
type Operation = {
  p_owner_id: string;
  p_kind: EntityKind;
  p_id: string;
  p_data: Remote["data"];
  p_expected_revision: number;
  p_op_id: string;
};
type RpcResult =
  | { data: { applied: boolean; record: Remote } | null; error: null }
  | { data: null; error: Error };
const key = (owner: string, kind: string, id: string) =>
  JSON.stringify([owner, kind, id]);

// Only the remote boundary is simulated; every local read/write uses real idb transactions.
function remoteJournal() {
  let user = alice;
  const records = new Map<string, Remote>();
  const ledger = new Map<string, { applied: boolean; record: Remote }>();
  const callbacks: Array<
    (
      event: string,
      session: { user: { id: string; email: string } } | null,
    ) => void
  > = [];
  const session = () =>
    user ? { user: { id: user, email: `${user}@example.test` } } : null;
  let beforeApply: (() => Promise<void>) | undefined;
  let beforeRead: (() => Promise<void>) | undefined;
  let loseReply = false;
  const client = {
    auth: {
      getSession: async () => ({ data: { session: session() }, error: null }),
      onAuthStateChange: (callback: (typeof callbacks)[number]) => {
        callbacks.push(callback);
      },
      signOut: async () => {
        switchUser("");
        return { error: null };
      },
    },
    rpc: async (_name: string, operation: Operation): Promise<RpcResult> => {
      await beforeApply?.();
      if (operation.p_owner_id !== user)
        return { data: null, error: new Error("Account changed") };
      const operationKey = key(user, "operation", operation.p_op_id);
      let result = ledger.get(operationKey);
      if (!result) {
        const recordKey = key(user, operation.p_kind, operation.p_id);
        const previous = records.get(recordKey);
        if ((previous?.revision ?? 0) !== operation.p_expected_revision) {
          result = { applied: false, record: previous! };
        } else {
          const record = {
            kind: operation.p_kind,
            id: operation.p_id,
            data: structuredClone(operation.p_data),
            revision: operation.p_expected_revision + 1,
          };
          records.set(recordKey, record);
          result = { applied: true, record };
        }
        ledger.set(operationKey, result);
      }
      if (loseReply) {
        loseReply = false;
        return { data: null, error: new Error("Response lost after commit") };
      }
      return { data: structuredClone(result), error: null };
    },
    from: () => {
      const filters = new Map<string, string>();
      let after = "";
      let count = 500;
      const query = {
        select: () => query,
        eq: (field: string, value: string) => {
          filters.set(field, value);
          return query;
        },
        order: () => query,
        limit: (value: number) => {
          count = value;
          return query;
        },
        gt: (_field: string, value: string) => {
          after = value;
          return query;
        },
        then: (
          resolve: (result: { data: Remote[]; error: Error | null }) => unknown,
          reject: (reason: unknown) => unknown,
        ) =>
          (async () => {
            await beforeRead?.();
            if (filters.get("owner_id") !== user)
              return { data: [], error: new Error("Account changed") };
            const data = [...records.entries()]
              .filter(
                ([recordKey, record]) =>
                  recordKey === key(user, record.kind, record.id) &&
                  record.kind === filters.get("kind") &&
                  record.id > after,
              )
              .map(([, record]) => structuredClone(record))
              .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
              .slice(0, count);
            return { data, error: null };
          })().then(resolve, reject),
      };
      return query;
    },
  };
  function switchUser(id: string) {
    user = id;
    callbacks.forEach((callback) => callback("SIGNED_IN", session()));
  }
  return {
    client,
    records,
    switchUser,
    pauseApply: (callback?: () => Promise<void>) => {
      beforeApply = callback;
    },
    pauseRead: (callback?: () => Promise<void>) => {
      beforeRead = callback;
    },
    loseNextReply: () => {
      loseReply = true;
    },
  };
}
let remote = remoteJournal();
let connection: {
  onLine: boolean;
  serviceWorker?: {
    getRegistration: () => Promise<{
      pushManager: {
        getSubscription: () => Promise<{
          endpoint: string;
          unsubscribe: () => Promise<boolean>;
        }>;
      };
    }>;
  };
};
beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("BroadcastChannel", undefined);
  connection = { onLine: false };
  vi.stubGlobal("navigator", connection);
  vi.stubGlobal("window", {
    setInterval: vi.fn(),
    addEventListener: vi.fn(),
    location: { origin: "https://snaga.example", pathname: "/" },
  });
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "public-test-key");
  remote = remoteJournal();
  vi.mocked(getCloudClient).mockReturnValue(remote.client as never);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
const readyStore = async () => {
  const store = createStore();
  await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
  expect(store.getSnapshot().storageFailed).toBe(false);
  return store;
};
const finishSync = async (store: { getSnapshot: () => FitnessStore }) => {
  await store.getSnapshot().cloud.sync();
  await store.getSnapshot().cloud.sync();
};

describe("durable owner-isolated journal synchronization", () => {
  it("disables this device's private push before signing out", async () => {
    const store = await readyStore();
    let subscribed = true;
    connection.serviceWorker = {
      getRegistration: async () => ({
        pushManager: {
          getSubscription: async () => ({
            endpoint: "https://push.example/device",
            unsubscribe: async () => {
              subscribed = false;
              return true;
            },
          }),
        },
      }),
    };
    vi.spyOn(remote.client, "rpc").mockResolvedValueOnce({
      data: null,
      error: null,
    });
    await store.getSnapshot().cloud.signOut();
    expect(subscribed).toBe(false);
    expect(store.getSnapshot().cloud.userId).toBeNull();
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    expect(store.getSnapshot().state.measurements).toEqual([]);
  });

  it.each(["signOut", "deleteAccount"] as const)(
    "does not %s while private push cannot be disabled remotely",
    async (action) => {
      const store = await readyStore();
      await store.getSnapshot().save("measurement", weight(80));
      let subscribed = true;
      connection.serviceWorker = {
        getRegistration: async () => ({
          pushManager: {
            getSubscription: async () => ({
              endpoint: "https://push.example/device",
              unsubscribe: async () => {
                subscribed = false;
                return true;
              },
            }),
          },
        }),
      };
      vi.spyOn(remote.client, "rpc").mockResolvedValueOnce({
        data: null,
        error: new Error("Offline"),
      });
      await expect(store.getSnapshot().cloud[action]()).rejects.toThrow(
        "Could not disable private reminders",
      );
      expect(subscribed).toBe(true);
      expect(store.getSnapshot().cloud.userId).toBe(alice);
      expect(store.getSnapshot().state.measurements).toEqual([weight(80)]);
    },
  );

  it("saves a newer edit while an upload waits and never overwrites it with the old acknowledgement", async () => {
    const store = await readyStore();
    await store.getSnapshot().save("measurement", weight(80));
    const started = deferred();
    const release = deferred();
    remote.pauseApply(async () => {
      started.resolve();
      await release.promise;
    });
    connection.onLine = true;
    const upload = store.getSnapshot().cloud.sync();
    await started.promise;
    await store.getSnapshot().save("measurement", weight(82));
    expect(store.getSnapshot().state.measurements).toEqual([weight(82)]);
    release.resolve();
    await upload;
    await finishSync(store);
    expect(store.getSnapshot().state.measurements).toEqual([weight(82)]);
    expect(
      remote.records.get(key(alice, "measurement", "weight"))?.data,
    ).toEqual(weight(82));
    expect(store.getSnapshot().cloud.pending).toBe(0);
    expect(store.getSnapshot().cloud.conflicts).toEqual([]);
  });
  it("persists and hydrates every added journal kind across reload and backup", async () => {
    const store = await readyStore();
    const food = {
      id: "oats",
      name: "Oats",
      nameBs: "Zob",
      calories: 380,
      protein: 12,
      carbs: 60,
      fat: 7,
      fibre: 9,
      source: "label",
      estimated: false,
      allergens: "",
      pricePerKg: null,
    };
    const recipe = {
      id: "porridge",
      name: "Porridge",
      cookedGrams: 200,
      ingredients: [{ food, grams: 50 }],
    };
    const schedule = {
      id: "schedule",
      date: "2026-11-26",
      dayIndex: 1,
      location: "gym" as const,
      sessionId: null,
    };
    const favorite = { id: "favorite", food, grams: 50 };
    const mealPlan = {
      id: "plan",
      date: "2026-11-26",
      meal: "breakfast" as const,
      recipe,
      grams: 200,
      batchId: "batch",
      batchGrams: 400,
      cookDate: "2026-11-26",
    };
    const dayReview = {
      id: "review",
      date: "2026-11-26",
      confirmedAt: "2026-11-26T12:00:00.000Z",
      entries: [
        {
          id: "entry",
          grams: 100,
          calories: 100,
          protein: 4,
          carbs: 15,
          fat: 2,
          fibre: null,
        },
      ],
    };
    const checkIn = {
      id: "check",
      weekStart: "2026-11-23",
      reviewedAt: "2026-11-26T12:00:00.000Z",
      fatigue: 3,
      hunger: 2,
      notes: "",
      caloriesBefore: null,
      caloriesSuggested: null,
      accepted: false,
    };
    const preferences = {
      id: "preferences" as const,
      trainingReminders: true,
      weighInReminders: false,
      trainingTime: "18:00",
      weighInTime: "08:00",
      weighInDay: 1,
      timezone: "Europe/Sarajevo",
    };
    await store.getSnapshot().save("schedule", schedule);
    await store.getSnapshot().save("favorite", favorite);
    await store.getSnapshot().save("mealPlan", mealPlan);
    await store.getSnapshot().save("dayReview", dayReview);
    await store.getSnapshot().save("checkIn", checkIn);
    await store.getSnapshot().save("preferences", preferences);
    await expect(
      store.getSnapshot().remove("preferences", "wrong-id"),
    ).rejects.toThrow("Invalid journal data");
    const reopened = await readyStore();
    expect(reopened.getSnapshot().state).toMatchObject({
      schedules: [schedule],
      favorites: [favorite],
      mealPlans: [mealPlan],
      dayReviews: [dayReview],
      checkIns: [checkIn],
      preferences,
    });
    expect(
      JSON.parse(await reopened.getSnapshot().exportBackup()).records,
    ).toHaveLength(6);
    connection.onLine = true;
    await finishSync(reopened);
    expect(remote.records.size).toBe(6);
    expect(reopened.getSnapshot().cloud.pending).toBe(0);
  });

  it("replays a committed-but-lost response after reload and rebases a newer offline edit", async () => {
    const first = await readyStore();
    await first.getSnapshot().save("measurement", weight(80));
    remote.loseNextReply();
    connection.onLine = true;
    await expect(first.getSnapshot().cloud.sync()).rejects.toThrow(
      "Response lost",
    );
    expect(first.getSnapshot().cloud.pending).toBe(1);
    connection.onLine = false;
    await first.getSnapshot().save("measurement", weight(83));
    const reopened = await readyStore();
    expect(reopened.getSnapshot().state.measurements).toEqual([weight(83)]);
    expect(reopened.getSnapshot().cloud.pending).toBe(1);
    connection.onLine = true;
    await finishSync(reopened);
    expect(remote.records.get(key(alice, "measurement", "weight"))).toEqual({
      kind: "measurement",
      id: "weight",
      data: weight(83),
      revision: 2,
    });
    expect(reopened.getSnapshot().cloud.pending).toBe(0);
    expect(reopened.getSnapshot().cloud.conflicts).toEqual([]);
  });

  it("retains the latest competing local edit until the user resolves the CAS conflict", async () => {
    const store = await readyStore();
    await store.getSnapshot().save("measurement", weight(80));
    remote.records.set(key(alice, "measurement", "weight"), {
      kind: "measurement",
      id: "weight",
      data: weight(90),
      revision: 2,
    });
    const started = deferred();
    const release = deferred();
    remote.pauseApply(async () => {
      started.resolve();
      await release.promise;
    });
    connection.onLine = true;
    const upload = store.getSnapshot().cloud.sync();
    await started.promise;
    await store.getSnapshot().save("measurement", weight(84));
    release.resolve();
    await upload;
    expect(store.getSnapshot().state.measurements).toEqual([weight(84)]);
    expect(store.getSnapshot().cloud.conflicts).toHaveLength(1);
    await store
      .getSnapshot()
      .cloud.resolveConflict(
        store.getSnapshot().cloud.conflicts[0].key,
        "local",
      );
    await finishSync(store);
    expect(
      remote.records.get(key(alice, "measurement", "weight"))?.data,
    ).toEqual(weight(84));
    expect(store.getSnapshot().cloud.pending).toBe(0);
  });

  it("keeps a remote tombstone when chosen instead of resurrecting an offline edit", async () => {
    const store = await readyStore();
    await store.getSnapshot().save("measurement", weight(80));
    remote.records.set(key(alice, "measurement", "weight"), {
      kind: "measurement",
      id: "weight",
      data: null,
      revision: 2,
    });
    connection.onLine = true;
    await store.getSnapshot().cloud.sync();
    expect(store.getSnapshot().state.measurements).toEqual([weight(80)]);
    expect(store.getSnapshot().cloud.conflicts).toHaveLength(1);
    await store
      .getSnapshot()
      .cloud.resolveConflict(
        store.getSnapshot().cloud.conflicts[0].key,
        "remote",
      );
    await finishSync(store);
    expect(store.getSnapshot().state.measurements).toEqual([]);
    expect(store.getSnapshot().cloud.pending).toBe(0);
    connection.onLine = false;
    expect((await readyStore()).getSnapshot().state.measurements).toEqual([]);
    expect(
      remote.records.get(key(alice, "measurement", "weight"))?.data,
    ).toBeNull();
  });

  it("retains an unacknowledged mutation after a rejected API write and reload", async () => {
    const store = await readyStore();
    await store.getSnapshot().save("measurement", weight(81));
    remote.pauseApply(async () => {
      throw new Error("API unavailable");
    });
    connection.onLine = true;
    await expect(store.getSnapshot().cloud.sync()).rejects.toThrow(
      "API unavailable",
    );
    connection.onLine = false;
    const reopened = await readyStore();
    expect(reopened.getSnapshot().cloud.pending).toBe(1);
    expect(reopened.getSnapshot().state.measurements).toEqual([weight(81)]);
    remote.pauseApply();
    connection.onLine = true;
    await finishSync(reopened);
    expect(
      remote.records.get(key(alice, "measurement", "weight"))?.data,
    ).toEqual(weight(81));
    expect(reopened.getSnapshot().cloud.pending).toBe(0);
  });

  it("isolates a new account from an old in-flight write and preserves the old account's pending journal", async () => {
    const store = await readyStore();
    await store.getSnapshot().save("measurement", weight(80));
    const started = deferred();
    const release = deferred();
    remote.pauseApply(async () => {
      started.resolve();
      await release.promise;
    });
    connection.onLine = true;
    const upload = store.getSnapshot().cloud.sync();
    const rejected = expect(upload).rejects.toThrow("Account changed");
    await started.promise;
    connection.onLine = false;
    remote.switchUser(bob);
    expect(store.getSnapshot().cloud.userId).toBe(bob);
    expect(store.getSnapshot().state.measurements).toEqual([]);
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    await store.getSnapshot().save("measurement", weight(70));
    release.resolve();
    await rejected;
    expect(store.getSnapshot().state.measurements).toEqual([weight(70)]);
    expect(remote.records.has(key(bob, "measurement", "weight"))).toBe(false);
    remote.switchUser(alice);
    await vi.waitFor(() => expect(store.getSnapshot().ready).toBe(true));
    expect(store.getSnapshot().state.measurements).toEqual([weight(80)]);
    expect(store.getSnapshot().cloud.pending).toBe(1);
    connection.onLine = true;
    await finishSync(store);
    expect(
      remote.records.get(key(alice, "measurement", "weight"))?.data,
    ).toEqual(weight(80));
  });

  it("downloads more than one page without dropping records when an earlier ID is inserted", async () => {
    const store = await readyStore();
    for (let index = 1; index <= 501; index++) {
      const id = String(index).padStart(4, "0");
      remote.records.set(key(alice, "measurement", id), {
        kind: "measurement",
        id,
        data: weight(80, id),
        revision: 1,
      });
    }
    let pages = 0;
    remote.pauseRead(async () => {
      if (++pages === 7)
        remote.records.set(key(alice, "measurement", "0000"), {
          kind: "measurement",
          id: "0000",
          data: weight(75, "0000"),
          revision: 1,
        });
    });
    connection.onLine = true;
    await finishSync(store);
    expect(store.getSnapshot().state.measurements).toHaveLength(502);
    expect(
      store.getSnapshot().state.measurements.some((row) => row.id === "0501"),
    ).toBe(true);
    expect(store.getSnapshot().cloud.userId).toBe(alice);
  });

  it("does not restore a deleted device cache from an earlier in-flight download", async () => {
    const store = await readyStore();
    remote.records.set(key(alice, "measurement", "weight"), {
      kind: "measurement",
      id: "weight",
      data: weight(80),
      revision: 1,
    });
    const started = deferred();
    const release = deferred();
    remote.pauseRead(async () => {
      started.resolve();
      await release.promise;
    });
    connection.onLine = true;
    const download = store.getSnapshot().cloud.sync();
    const rejected = expect(download).rejects.toThrow("Account changed");
    await started.promise;
    await store.getSnapshot().deleteLocal();
    connection.onLine = false;
    release.resolve();
    await rejected;
    expect(store.getSnapshot().state.measurements).toEqual([]);
    expect((await readyStore()).getSnapshot().state.measurements).toEqual([]);
  });
});
