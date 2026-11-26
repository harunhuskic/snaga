import { useSyncExternalStore } from "react";
import { openDB } from "idb";
import type { DBSchema, IDBPDatabase } from "idb";
import { createClient } from "@supabase/supabase-js";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { emptyData, schemas } from "./domain";
import type { AppData, EntityKind, EntityMap } from "./domain";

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
    pending: number;
    conflicts: Array<{ key: string; label: string }>;
    signIn: (email: string) => Promise<void>;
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
    }
  }
  return state;
}

interface StoreController {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => FitnessStore;
}

export function createStore(): StoreController {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const configured = Boolean(url && anonKey);
  let client: SupabaseClient | null = null;
  let db: IDBPDatabase<JournalDB>;
  let storageOpened = false;
  let owner = "guest";
  let desiredOwner = "guest";
  let epoch = 0;
  let sessionLoaded = false;
  let rows: LocalRecord[] = [];
  let queue: Promise<unknown> = Promise.resolve();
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
    try {
      const loaded = await db.getAllFromIndex("records", "owner", owner);
      for (const row of loaded) {
        if (
          row.owner !== owner ||
          row.key !== keyOf(owner, row.kind, row.id) ||
          !kinds.includes(row.kind) ||
          !idSchema.safeParse(row.id).success ||
          !Number.isSafeInteger(row.revision) ||
          row.revision < 0 ||
          typeof row.dirty !== "boolean" ||
          !z.string().uuid().safeParse(row.opId).success
        )
          throw invalid();
        if (row.data !== null) validateData(row.kind, row.id, row.data);
        if (row.conflict) parseRemote(row.conflict);
      }
      rows = loaded;
    } catch (error) {
      publish({ storageFailed: true });
      throw error;
    }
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
    if (!client || owner === "guest") {
      publish({ status: "local" });
      return;
    }
    if (!navigator.onLine) {
      publish({ status: "offline" });
      return;
    }
    await loadRows();
    current(token);
    publish({ status: "syncing", error: null });
    for (const local of rows.filter((row) => row.dirty && !row.conflict)) {
      current(token);
      const { data, error } = await client.rpc("apply_record", {
        p_kind: local.kind,
        p_id: local.id,
        p_data: local.data,
        p_expected_revision: local.revision,
        p_op_id: local.opId,
      });
      current(token);
      if (error) throw error;
      if (!data || typeof data.applied !== "boolean") throw invalid();
      const remote = parseRemote(data.record);
      if (!sameKey(local, remote)) throw invalid();
      const next: LocalRecord = data.applied
        ? {
            ...local,
            revision: remote.revision,
            dirty: false,
            conflict: undefined,
          }
        : { ...local, conflict: remote };
      await persist([next]);
      current(token);
      rows = rows.map((row) => (row.key === next.key ? next : row));
      refresh();
    }
    const remoteRows: RemoteRecord[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client
        .from("journal_records")
        .select("kind,id,data,revision")
        .order("kind")
        .order("id")
        .range(offset, offset + 499);
      current(token);
      if (error) throw error;
      const page = (data ?? []).map(parseRemote);
      remoteRows.push(...page);
      if (page.length < 500) break;
    }
    const updated: LocalRecord[] = [];
    for (const remote of remoteRows) {
      const local = rows.find((row) => sameKey(row, remote));
      if (local?.dirty) {
        if (remote.revision !== local.revision)
          updated.push({ ...local, conflict: remote });
      } else {
        updated.push({
          ...remote,
          key: keyOf(owner, remote.kind, remote.id),
          owner,
          dirty: false,
          opId: crypto.randomUUID(),
        });
      }
    }
    await persist(updated);
    await loadRows();
    current(token);
    refresh();
    publish({ status: cleanStatus(), error: null });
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
  const sync = () => run(syncCurrent);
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
        (kind === "profile" && id !== "profile")
      )
        throw invalid();
      await writeRecord(kind, id, null, token);
      if (owner !== "guest") backgroundSync();
    });
  const adoptSession = (session: Session | null) => {
    const nextOwner = session?.user.id ?? "guest";
    if (sessionLoaded && desiredOwner === nextOwner) {
      if (owner === desiredOwner && snapshot.ready)
        publish({
          cloud: { ...snapshot.cloud, userEmail: session?.user.email ?? null },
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
      cloud: { ...snapshot.cloud, userEmail: session?.user.email ?? null },
    });
    void enqueue(async () => {
      if (token !== epoch) return;
      owner = nextOwner;
      try {
        await loadRows();
        current(token);
        refresh();
        publish({ status: cleanStatus() });
        if (owner !== "guest") await syncCurrent(token);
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
      signOut: () =>
        run(async () => {
          if (!client) return;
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
      importLocal: () =>
        run(async (token) => {
          if (owner === "guest" || !client)
            throw new Error(
              "Sign in before importing the device journal. / Prijavi se prije uvoza dnevnika uređaja.",
            );
          await syncCurrent(token);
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
        }),
      deleteAccount: () =>
        run(async (token) => {
          if (!client || owner === "guest")
            throw new Error("Sign in first. / Prvo se prijavi.");
          const { error } = await client.rpc("delete_account");
          current(token);
          if (error) throw error;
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
        current(token);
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
        client = createClient(url!, anonKey!);
        client.auth.onAuthStateChange((_event, session) =>
          adoptSession(session),
        );
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        adoptSession(data.session);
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
