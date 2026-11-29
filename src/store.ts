import { useSyncExternalStore } from "react";
import { openDB } from "idb";
import type { DBSchema, IDBPDatabase } from "idb";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getCloudClient } from "./cloud";
import { z } from "zod";
import { emptyData, schemas } from "./domain";
import type { AppData, EntityKind, EntityMap } from "./domain";

import { clearPhotos } from "./progress-photos";
interface BackupRecord {
  kind: EntityKind;
  id: string;
  data: EntityMap[EntityKind];
}
interface RemoteRecord {
  kind: EntityKind;
  id: string;
  data: EntityMap[EntityKind] | null;
  revision: number;
}
interface LocalRecord extends RemoteRecord {
  key: string;
  owner: string;
  dirty: boolean;
  opId: string;
  conflict?: RemoteRecord;
  operation?: {
    opId: string;
    data: EntityMap[EntityKind] | null;
    revision: number;
  };
}
interface JournalDB extends DBSchema {
  records: { key: string; value: LocalRecord; indexes: { owner: string } };
}
export interface FitnessStore {
  state: AppData;
  ready: boolean;
  error: string | null;
  storageFailed: boolean;
  status: "local" | "offline" | "syncing" | "synced" | "conflict" | "error";
  save: <K extends EntityKind>(kind: K, data: EntityMap[K]) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  cloud: {
    configured: boolean;
    userEmail: string | null;
    userId: string | null;
    pending: number;
    conflicts: Array<{ key: string; label: string }>;
    signIn: (email: string) => Promise<void>;
    /** Completes sign-in with the emailed one-time code (needed inside installed iPhone apps, which can't receive the link). */
    verifyCode: (email: string, code: string) => Promise<void>;
    signOut: () => Promise<void>;
    sync: () => Promise<void>;
    resolveConflict: (key: string, keep: "local" | "remote") => Promise<void>;
    importLocal: () => Promise<void>;
    deleteAccount: () => Promise<void>;
  };
  exportBackup: () => Promise<string>;
  importBackup: (text: string) => Promise<void>;
  deleteLocal: () => Promise<void>;
}

const kinds = [
  "profile",
  "workout",
  "foodLog",
  "recipe",
  "food",
  "measurement",
  "schedule",
  "favorite",
  "mealPlan",
  "dayReview",
  "checkIn",
  "preferences",
] as const;
const kindSchema = z.enum(kinds);
const idSchema = z.string().min(1).max(120);
const remoteSchema = z
  .object({
    kind: kindSchema,
    id: idSchema,
    data: z.unknown(),
    revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();
const backupSchema = z
  .object({
    format: z.literal("snaga"),
    version: z.literal(1),
    exportedAt: z.string().datetime(),
    records: z.array(
      z.object({ kind: kindSchema, id: idSchema, data: z.unknown() }).strict(),
    ),
  })
  .strict();
const invalid = () =>
  new Error(
    "Invalid journal data. Nothing was imported. / Neispravni podaci dnevnika. Ništa nije uvezeno.",
  );
const keyOf = (owner: string, kind: EntityKind, id: string) =>
  JSON.stringify([owner, kind, id]);
const sameKey = (
  a: { kind: EntityKind; id: string },
  b: { kind: EntityKind; id: string },
) => a.kind === b.kind && a.id === b.id;
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => JSON.stringify(key) + ":" + canonical(item))
        .join(",") +
      "}"
    );
  return JSON.stringify(value) ?? "null";
};
const equal = (a: unknown, b: unknown) => canonical(a) === canonical(b);
function validateData(
  kind: EntityKind,
  id: string,
  value: unknown,
): EntityMap[EntityKind] {
  const parsed = schemas[kind].safeParse(value);
  if (!parsed.success || parsed.data.id !== id) throw invalid();
  return parsed.data;
}
function parseRemote(value: unknown): RemoteRecord {
  const parsed = remoteSchema.safeParse(value);
  if (!parsed.success) throw invalid();
  const row = parsed.data;
  if (
    (row.kind === "profile" || row.kind === "preferences") &&
    row.id !== row.kind
  )
    throw invalid();
  return {
    ...row,
    data: row.data === null ? null : validateData(row.kind, row.id, row.data),
  };
}
export function parseBackup(text: string): BackupRecord[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw invalid();
  }
  const parsed = backupSchema.safeParse(value);
  if (!parsed.success) throw invalid();
  const result = new Map<string, BackupRecord>();
  for (const row of parsed.data.records) {
    const data = validateData(row.kind, row.id, row.data);
    const key = keyOf("", row.kind, row.id);
    const previous = result.get(key);
    if (previous && !equal(previous.data, data))
      throw new Error(
        "Backup contains conflicting duplicate IDs. / Kopija sadrži različite zapise s istim ID-om.",
      );
    result.set(key, { kind: row.kind, id: row.id, data });
  }
  return [...result.values()];
}
export function serializeBackup(
  records: readonly BackupRecord[],
  exportedAt = new Date().toISOString(),
): string {
  const text = JSON.stringify(
    {
      format: "snaga",
      version: 1,
      exportedAt,
      records: records.map((row) => ({
        ...row,
        data: validateData(row.kind, row.id, row.data),
      })),
    },
    null,
    2,
  );
  parseBackup(text);
  return text;
}
export function mergeBackup(
  existing: readonly RemoteRecord[],
  incoming: readonly BackupRecord[],
): BackupRecord[] {
  return incoming.filter((row) => {
    const previous = existing.find((item) => sameKey(item, row));
    if (!previous) return true;
    if (
      !equal(
        previous.data === null
          ? null
          : validateData(previous.kind, previous.id, previous.data),
        row.data,
      )
    )
      throw new Error(
        "An existing record has the same ID with different data. Restore cancelled; your journal is unchanged. / Postojeći zapis ima isti ID i različite podatke. Uvoz je otkazan; dnevnik nije promijenjen.",
      );
    return false;
  });
}
function appData(rows: LocalRecord[]): AppData {
  const state = emptyData();
  for (const row of rows) {
    if (row.data === null) continue;
    const data = validateData(row.kind, row.id, row.data);
    switch (row.kind) {
      case "profile":
        state.profile = data as EntityMap["profile"];
        break;
      case "workout":
        state.workouts.push(data as EntityMap["workout"]);
        break;
      case "foodLog":
        state.foodLogs.push(data as EntityMap["foodLog"]);
        break;
      case "recipe":
        state.recipes.push(data as EntityMap["recipe"]);
        break;
      case "food":
        state.foods.push(data as EntityMap["food"]);
        break;
      case "measurement":
        state.measurements.push(data as EntityMap["measurement"]);
        break;
      case "schedule":
        state.schedules.push(data as EntityMap["schedule"]);
        break;
      case "favorite":
        state.favorites.push(data as EntityMap["favorite"]);
        break;
      case "mealPlan":
        state.mealPlans.push(data as EntityMap["mealPlan"]);
        break;
      case "dayReview":
        state.dayReviews.push(data as EntityMap["dayReview"]);
        break;
      case "checkIn":
        state.checkIns.push(data as EntityMap["checkIn"]);
        break;
      case "preferences":
        state.preferences = data as EntityMap["preferences"];
        break;
    }
  }
  return state;
}

interface StoreController {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => FitnessStore;
}

export function createStore(): StoreController {
  const configured = Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
  let client: SupabaseClient | null = null;
  let db: IDBPDatabase<JournalDB>;
  let storageOpened = false;
  let owner = "guest";
  let desiredOwner = "guest";
  let epoch = 0;
  let sessionLoaded = false;
  let rows: LocalRecord[] = [];
  let queue: Promise<unknown> = Promise.resolve();
  let syncing: { token: number; promise: Promise<void> } | undefined;
  const listeners = new Set<() => void>();
  const channel =
    typeof BroadcastChannel === "undefined"
      ? null
      : new BroadcastChannel("snaga-journal");
  let snapshot: FitnessStore;
  const publish = (patch: Partial<FitnessStore> = {}) => {
    snapshot = {
      ...snapshot,
      ...patch,
      cloud: {
        ...snapshot.cloud,
        ...patch.cloud,
        pending: rows.filter((row) => row.dirty).length,
        conflicts: rows
          .filter((row) => row.conflict)
          .map((row) => ({ key: row.key, label: `${row.kind}: ${row.id}` })),
      },
    };
    listeners.forEach((listener) => listener());
  };
  const failure = (error: unknown) => {
    const message =
      error instanceof Error
        ? error.message
        : "Journal operation failed / Operacija dnevnika nije uspjela";
    publish({ error: message, status: navigator.onLine ? "error" : "offline" });
  };
  const enqueue = <T>(action: () => Promise<T>): Promise<T> => {
    const execute = () =>
      navigator.locks
        ? navigator.locks.request("snaga-journal", action)
        : action();
    const result = queue.then(execute);
    queue = result.catch(() => undefined);
    return result;
  };
  const current = (token: number) => {
    if (token !== epoch || owner !== desiredOwner)
      throw new Error(
        "Account changed. Please retry in the current journal. / Račun je promijenjen. Pokušaj u trenutnom dnevniku.",
      );
  };
  const loadRows = async () => {
    const token = epoch;
    const loadingOwner = owner;
    let loaded: LocalRecord[];
    try {
      loaded = await db.getAllFromIndex("records", "owner", loadingOwner);
      for (const row of loaded) {
        if (
          row.owner !== loadingOwner ||
          row.key !== keyOf(loadingOwner, row.kind, row.id) ||
          !kinds.includes(row.kind) ||
          !idSchema.safeParse(row.id).success ||
          ((row.kind === "profile" || row.kind === "preferences") &&
            row.id !== row.kind) ||
          !Number.isSafeInteger(row.revision) ||
          row.revision < 0 ||
          typeof row.dirty !== "boolean" ||
          !z.string().uuid().safeParse(row.opId).success
        )
          throw invalid();
        if (row.data !== null) validateData(row.kind, row.id, row.data);
        if (row.conflict && !sameKey(row, parseRemote(row.conflict)))
          throw invalid();
        if (row.operation) {
          if (
            !row.dirty ||
            !z.string().uuid().safeParse(row.operation.opId).success ||
            !Number.isSafeInteger(row.operation.revision) ||
            row.operation.revision < 0
          )
            throw invalid();
          if (row.operation.data !== null)
            validateData(row.kind, row.id, row.operation.data);
        }
      }
    } catch (error) {
      if (token === epoch) publish({ storageFailed: true });
      throw error;
    }
    current(token);
    rows = loaded;
  };
  const refresh = () => publish({ state: appData(rows), ready: true });
  const persist = async (updated: LocalRecord[], removed: string[] = []) => {
    const tx = db.transaction("records", "readwrite");
    await Promise.all([
      ...updated.map((row) => tx.store.put(row)),
      ...removed.map((key) => tx.store.delete(key)),
    ]);
    await tx.done;
    channel?.postMessage(owner);
  };
  const cleanStatus = () =>
    rows.some((row) => row.conflict)
      ? ("conflict" as const)
      : owner === "guest"
        ? ("local" as const)
        : !navigator.onLine
          ? ("offline" as const)
          : rows.some((row) => row.dirty)
            ? ("local" as const)
            : ("synced" as const);
  const syncCurrent = async (token: number) => {
    current(token);
    const pending = await run(async () => {
      current(token);
      return rows
        .filter((row) => row.dirty && !row.conflict)
        .map((row) => row.key);
    });
    if (!client || owner === "guest") {
      publish({ status: "local" });
      return;
    }
    if (!navigator.onLine) {
      publish({ status: "offline" });
      return;
    }
    const syncOwner = owner;
    publish({ status: "syncing", error: null });
    for (const key of pending) {
      // Persist the exact attempted mutation before sending: a lost response must replay it.
      const local = await run(async () => {
        current(token);
        const latest = rows.find((row) => row.key === key);
        if (!latest?.dirty || latest.conflict) return null;
        if (latest.operation) return latest;
        const next = {
          ...latest,
          operation: {
            opId: latest.opId,
            data: latest.data,
            revision: latest.revision,
          },
        };
        await persist([next]);
        return next;
      });
      if (!local) continue;
      const operation = local.operation!;
      current(token);
      const { data, error } = await client.rpc("apply_record", {
        p_kind: local.kind,
        p_id: local.id,
        p_data: operation.data,
        p_expected_revision: operation.revision,
        p_op_id: operation.opId,
        p_owner_id: syncOwner,
      });
      current(token);
      if (error) throw error;
      if (!data || typeof data.applied !== "boolean") throw invalid();
      const remote = parseRemote(data.record);
      if (
        !sameKey(local, remote) ||
        (data.applied &&
          (remote.revision !== operation.revision + 1 ||
            !equal(remote.data, operation.data)))
      )
        throw invalid();
      await run(async () => {
        current(token);
        const latest = rows.find((row) => row.key === key);
        if (latest?.operation?.opId !== operation.opId) return;
        const next: LocalRecord = data.applied
          ? {
              ...latest,
              revision: remote.revision,
              dirty: latest.opId !== operation.opId,
              operation: undefined,
              conflict: undefined,
            }
          : { ...latest, operation: undefined, conflict: remote };
        await persist([next]);
        await loadRows();
        refresh();
      });
    }
    const remoteRows: RemoteRecord[] = [];
    // Keyset pagination cannot skip an existing row when another device inserts before a page.
    for (const kind of kinds) {
      let after: string | undefined;
      for (;;) {
        current(token);
        let query = client
          .from("journal_records")
          .select("kind,id,data,revision")
          .eq("owner_id", syncOwner)
          .eq("kind", kind)
          .order("id")
          .limit(500);
        if (after !== undefined) query = query.gt("id", after);
        const { data, error } = await query;
        current(token);
        if (error) throw error;
        const page = (data ?? []).map(parseRemote);
        if (
          page.some(
            (row: RemoteRecord) =>
              row.kind !== kind || (after !== undefined && row.id <= after),
          )
        )
          throw invalid();
        remoteRows.push(...page);
        if (page.length < 500) break;
        const next = page[page.length - 1].id;
        if (after !== undefined && next <= after) throw invalid();
        after = next;
      }
    }
    await run(async () => {
      current(token);
      const updated: LocalRecord[] = [];
      for (const remote of remoteRows) {
        const local = rows.find((row) => sameKey(row, remote));
        if (local?.dirty) {
          if (!local.operation && remote.revision > local.revision)
            updated.push({ ...local, conflict: remote });
        } else if (!local || remote.revision >= local.revision) {
          updated.push({
            ...remote,
            key: keyOf(syncOwner, remote.kind, remote.id),
            owner: syncOwner,
            dirty: false,
            opId: crypto.randomUUID(),
          });
        }
      }
      await persist(updated);
      await loadRows();
      refresh();
      publish({ status: cleanStatus(), error: null });
    });
  };
  const run = <T>(action: (token: number) => Promise<T>): Promise<T> => {
    const token = epoch;
    return enqueue(async () => {
      try {
        current(token);
        if (!db || !snapshot.ready || snapshot.storageFailed)
          throw new Error("Journal is not ready. / Dnevnik nije spreman.");
        await loadRows();
        current(token);
        return await action(token);
      } catch (error) {
        if (token === epoch) failure(error);
        throw error;
      }
    });
  };
  const sync = (): Promise<void> => {
    const token = epoch;
    if (syncing?.token === token) return syncing.promise;
    const promise = syncCurrent(token)
      .catch((error: unknown) => {
        if (token === epoch) failure(error);
        throw error;
      })
      .finally(() => {
        if (syncing?.promise !== promise) return;
        syncing = undefined;
        // A save made during an upload remains dirty; send it without delaying that save.
        if (
          token === epoch &&
          snapshot.status !== "error" &&
          navigator.onLine &&
          owner !== "guest" &&
          rows.some((row) => row.dirty && !row.conflict)
        )
          backgroundSync();
      });
    syncing = { token, promise };
    return promise;
  };
  const backgroundSync = () => {
    void sync().catch(() => undefined);
  };
  const writeRecord = async (
    kind: EntityKind,
    id: string,
    data: EntityMap[EntityKind] | null,
    token: number,
  ) => {
    const previous = rows.find((row) => row.kind === kind && row.id === id);
    const row: LocalRecord = {
      key: keyOf(owner, kind, id),
      owner,
      kind,
      id,
      data,
      revision: previous?.revision ?? 0,
      dirty: owner !== "guest",
      opId: crypto.randomUUID(),
      conflict: previous?.conflict,
      operation: previous?.operation,
    };
    current(token);
    await persist([row]);
    current(token);
    await loadRows();
    current(token);
    refresh();
    publish({ status: cleanStatus(), error: null });
  };
  const save: FitnessStore["save"] = (kind, data) =>
    run(async (token) => {
      const parsed = validateData(kind, data.id, data);
      await writeRecord(kind, parsed.id, parsed, token);
      if (owner !== "guest") backgroundSync();
    });
  const remove: FitnessStore["remove"] = (kind, id) =>
    run(async (token) => {
      if (
        !kindSchema.safeParse(kind).success ||
        !idSchema.safeParse(id).success ||
        ((kind === "profile" || kind === "preferences") && id !== kind)
      )
        throw invalid();
      await writeRecord(kind, id, null, token);
      if (owner !== "guest") backgroundSync();
    });
  const removeDevicePush = async (token: number) => {
    if (
      typeof navigator === "undefined" ||
      !navigator.serviceWorker?.getRegistration
    )
      return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    current(token);
    if (!subscription) return;
    if (!client || owner === "guest")
      throw new Error(
        "Sign in to disable this device's private reminders first. / Prijavi se da prvo isključiš privatne podsjetnike ovog uređaja.",
      );
    const { error } = await client.rpc("remove_push_subscription", {
      p_owner_id: owner,
      p_endpoint: subscription.endpoint,
    });
    current(token);
    if (error)
      throw new Error(
        "Could not disable private reminders. Reconnect and retry, or disable browser notifications before leaving this device. / Privatni podsjetnici nisu isključeni. Poveži se i pokušaj ponovo ili isključi obavijesti preglednika prije napuštanja uređaja.",
      );
    const removed = await subscription.unsubscribe();
    current(token);
    if (!removed)
      throw new Error(
        "Browser push subscription could not be removed. Disable browser notifications and retry. / Pretplata preglednika nije uklonjena. Isključi obavijesti preglednika i pokušaj ponovo.",
      );
  };
  const adoptSession = (session: Session | null) => {
    const nextOwner = session?.user.id ?? "guest";
    if (sessionLoaded && desiredOwner === nextOwner) {
      if (owner === desiredOwner && snapshot.ready)
        publish({
          cloud: {
            ...snapshot.cloud,
            userEmail: session?.user.email ?? null,
            userId: session?.user.id ?? null,
          },
        });
      return;
    }
    sessionLoaded = true;
    desiredOwner = nextOwner;
    const token = ++epoch;
    rows = [];
    publish({
      state: emptyData(),
      ready: false,
      error: null,
      status: "local",
      cloud: {
        ...snapshot.cloud,
        userEmail: session?.user.email ?? null,
        userId: session?.user.id ?? null,
      },
    });
    void enqueue(async () => {
      if (token !== epoch) return;
      owner = nextOwner;
      try {
        await loadRows();
        current(token);
        refresh();
        publish({ status: cleanStatus() });
        if (owner !== "guest") backgroundSync();
      } catch (error) {
        if (token === epoch) {
          publish({ ready: true });
          failure(error);
        }
      }
    });
  };
  const addRecords = async (incoming: BackupRecord[], token: number) => {
    const added = mergeBackup(rows, incoming);
    current(token);
    await persist(
      added.map((row) => ({
        ...row,
        key: keyOf(owner, row.kind, row.id),
        owner,
        revision: 0,
        dirty: owner !== "guest",
        opId: crypto.randomUUID(),
      })),
    );
    current(token);
    await loadRows();
    current(token);
    refresh();
    publish({ status: cleanStatus(), error: null });
    if (owner !== "guest") backgroundSync();
  };
  snapshot = {
    state: emptyData(),
    ready: false,
    error: null,
    storageFailed: false,
    status: "local",
    save,
    remove,
    cloud: {
      configured,
      userEmail: null,
      userId: null,
      pending: 0,
      conflicts: [],
      signIn: (email) =>
        run(async () => {
          if (!client)
            throw new Error(
              "Cloud is not configured. / Oblak nije konfigurisan.",
            );
          const parsed = z.string().trim().email().safeParse(email);
          if (!parsed.success)
            throw new Error(
              "Enter a valid email address. / Unesi ispravnu email adresu.",
            );
          const { error } = await client.auth.signInWithOtp({
            email: parsed.data,
            options: {
              emailRedirectTo:
                window.location.origin + window.location.pathname,
            },
          });
          if (error) throw error;
          publish({ error: null });
        }),
      verifyCode: (email, code) =>
        run(async () => {
          if (!client)
            throw new Error(
              "Cloud is not configured. / Oblak nije konfigurisan.",
            );
          const parsed = z
            .object({
              email: z.string().trim().email(),
              code: z.string().trim().regex(/^\d{6,10}$/),
            })
            .safeParse({ email, code });
          if (!parsed.success)
            throw new Error(
              "Enter your email and the code from the email (6–10 digits). / Unesi e-mail i kod iz e-maila (6–10 cifara).",
            );
          const { error } = await client.auth.verifyOtp({
            email: parsed.data.email,
            token: parsed.data.code,
            type: "email",
          });
          if (error) throw error;
          publish({ error: null });
        }),
      signOut: () =>
        run(async (token) => {
          if (!client) return;
          await removeDevicePush(token);
          const { error } = await client.auth.signOut({ scope: "local" });
          if (error) throw error;
          adoptSession(null);
        }),
      sync,
      resolveConflict: (key, keep) =>
        run(async (token) => {
          const local = rows.find((row) => row.key === key);
          if (!local?.conflict)
            throw new Error(
              "Conflict no longer exists. Sync again. / Sukob više ne postoji. Ponovi sinhronizaciju.",
            );
          const remote = local.conflict;
          const next: LocalRecord =
            keep === "remote"
              ? {
                  ...local,
                  data: remote.data,
                  revision: remote.revision,
                  dirty: false,
                  conflict: undefined,
                  opId: crypto.randomUUID(),
                }
              : {
                  ...local,
                  revision: remote.revision,
                  dirty: true,
                  conflict: undefined,
                  opId: crypto.randomUUID(),
                };
          current(token);
          await persist([next]);
          await loadRows();
          current(token);
          refresh();
          publish({ status: cleanStatus(), error: null });
          backgroundSync();
        }),
      importLocal: async () => {
        const token = epoch;
        await sync();
        return run(async () => {
          current(token);
          if (owner === "guest" || !client)
            throw new Error(
              "Sign in before importing the device journal. / Prijavi se prije uvoza dnevnika uređaja.",
            );
          current(token);
          if (rows.some((row) => row.conflict))
            throw new Error(
              "Resolve sync conflicts before importing. / Riješi sukobe prije uvoza.",
            );
          const guestRows = await db.getAllFromIndex(
            "records",
            "owner",
            "guest",
          );
          current(token);
          const incoming = guestRows
            .filter((row) => row.data !== null)
            .map((row) => ({
              kind: row.kind,
              id: row.id,
              data: validateData(row.kind, row.id, row.data),
            }));
          await addRecords(incoming, token);
        });
      },
      deleteAccount: () =>
        run(async (token) => {
          if (!client || owner === "guest")
            throw new Error("Sign in first. / Prvo se prijavi.");
          await removeDevicePush(token);
          const { error } = await client.rpc("delete_account", {
            p_owner_id: owner,
          });
          current(token);
          if (error) throw error;
          await clearPhotos(owner);
          await persist(
            [],
            rows.map((row) => row.key),
          );
          current(token);
          rows = [];
          refresh();
          // The server account is already gone even if the browser cannot revoke its expired session.
          const { error: signOutError } = await client.auth.signOut({
            scope: "local",
          });
          adoptSession(null);
          if (signOutError) throw signOutError;
        }),
    },
    exportBackup: () =>
      run(async () =>
        serializeBackup(
          rows
            .filter((row) => row.data !== null)
            .map((row) => ({ kind: row.kind, id: row.id, data: row.data! })),
        ),
      ),
    importBackup: (text) =>
      run(async (token) => addRecords(parseBackup(text), token)),
    deleteLocal: () =>
      run(async (token) => {
        // Invalidate network responses before removing this owner's cache.
        ++epoch;
        token = epoch;
        current(token);
        await clearPhotos(owner);
        await persist(
          [],
          rows.map((row) => row.key),
        );
        current(token);
        rows = [];
        refresh();
        publish({
          status: owner === "guest" ? "local" : "offline",
          error: null,
        });
      }),
  };
  channel?.addEventListener("message", (event) => {
    if (event.data !== desiredOwner) return;
    void run(async () => {
      refresh();
      publish({ status: cleanStatus() });
    }).catch(() => undefined);
  });
  window.addEventListener("online", backgroundSync);
  window.addEventListener("offline", () =>
    publish({ status: owner === "guest" ? "local" : "offline" }),
  );
  window.addEventListener("focus", backgroundSync);
  window.setInterval(() => {
    if (
      document.visibilityState === "visible" &&
      owner !== "guest" &&
      snapshot.ready
    )
      backgroundSync();
  }, 30000);
  void (async () => {
    try {
      db = await openDB<JournalDB>("snaga-journal", 1, {
        upgrade(database) {
          database
            .createObjectStore("records", { keyPath: "key" })
            .createIndex("owner", "owner");
        },
      });
      storageOpened = true;
      if (configured) {
        client = getCloudClient();
        if (!client)
          throw new Error(
            "Cloud is not configured. / Oblak nije konfigurisan.",
          );
        client.auth.onAuthStateChange((_event, session) =>
          adoptSession(session),
        );
        const sessionEpoch = epoch;
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        if (sessionEpoch === epoch) adoptSession(data.session);
      } else adoptSession(null);
      void navigator.storage?.persist?.().catch(() => undefined);
    } catch (error) {
      publish({
        ready: true,
        storageFailed: !storageOpened || snapshot.storageFailed,
      });
      failure(error);
    }
  })();
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
  };
}
let store: StoreController | undefined;
export function useFitnessStore(): FitnessStore {
  store ??= createStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
