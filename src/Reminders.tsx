import { useEffect, useState } from "react";
import { Bell, CalendarDays, Download } from "lucide-react";
import { preferencesSchema, tr } from "./domain";
import type { Preferences, ViewProps } from "./domain";
import { calendarFile, dueReminders } from "./reminder-utils";
import { getCloudClient } from "./cloud";

export default function Reminders({
  state,
  lang,
  save,
  notify,
  userId,
}: ViewProps & { userId: string | null }) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const [draft, setDraft] = useState<Preferences>(
    state.preferences ?? {
      id: "preferences",
      trainingReminders: false,
      weighInReminders: false,
      trainingTime: "18:00",
      weighInTime: "08:00",
      weighInDay: 1,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  );
  const [now, setNow] = useState(() => new Date()),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [push, setPush] = useState(false),
    [permission, setPermission] = useState(
      typeof Notification === "undefined"
        ? "unsupported"
        : Notification.permission,
    );
  const due = state.preferences
    ? dueReminders(
        state.preferences,
        state.schedules,
        state.measurements.map((m) => m.date),
        now,
      )
    : { date: "", due: [] };
  useEffect(() => {
    if (state.preferences) setDraft(state.preferences);
  }, [state.preferences]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let disposed = false;
    void navigator.serviceWorker
      ?.getRegistration()
      .then(async (registration) => {
        const subscription = await registration?.pushManager?.getSubscription();
        if (!disposed) setPush(Boolean(subscription));
      })
      .catch(() => {
        if (!disposed) setPush(false);
      });
    return () => {
      disposed = true;
    };
  }, [userId]);
  async function persist() {
    setBusy(true);
    setError("");
    try {
      const parsed = preferencesSchema.parse(draft);
      await save("preferences", parsed);
      notify(t("Reminder preferences saved", "Postavke podsjetnika sačuvane"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }
  async function togglePush(enable: boolean) {
    setBusy(true);
    setError("");
    let created: PushSubscription | null = null;
    try {
      const client = getCloudClient();
      if (!client || !userId)
        throw new Error(
          t(
            "Sign in to configured cloud sync first.",
            "Prvo se prijavi u podešenu sinhronizaciju.",
          ),
        );
      if (
        !window.isSecureContext ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      )
        throw new Error(
          t(
            "Web push is unavailable here. Use an installed HTTPS app or export calendar reminders.",
            "Web push ovdje nije dostupan. Koristi instaliranu HTTPS aplikaciju ili izvezi podsjetnike u kalendar.",
          ),
        );
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active)
        throw new Error(
          t(
            "Install/open the production HTTPS app first; no active service worker is registered here.",
            "Prvo instaliraj/otvori produkcijsku HTTPS aplikaciju; ovdje nema aktivnog servisnog procesa.",
          ),
        );
      const existing = await registration.pushManager.getSubscription();
      if (!enable) {
        if (existing) {
          const result = await client.rpc("remove_push_subscription", {
            p_owner_id: userId,
            p_endpoint: existing.endpoint,
          });
          if (result.error) throw result.error;
          await existing.unsubscribe();
        }
        setPush(false);
        notify(
          t("Push disabled on this device", "Push isključen na ovom uređaju"),
        );
        return;
      }
      const vapid = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
      if (!vapid)
        throw new Error(
          t(
            "Push delivery is not configured. See REMINDERS.md. Calendar reminders work without a server.",
            "Push dostava nije podešena. Pogledaj REMINDERS.md. Kalendarski podsjetnici rade bez servera.",
          ),
        );
      const granted = await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted")
        throw new Error(
          t(
            "Notification permission was not granted. Change it in browser settings if you want to try again.",
            "Dozvola za obavijesti nije odobrena. Za novi pokušaj promijeni postavke preglednika.",
          ),
        );
      const bytes = Uint8Array.from(
        atob(
          vapid
            .replace(/-/g, "+")
            .replace(/_/g, "/")
            .padEnd(Math.ceil(vapid.length / 4) * 4, "="),
        ),
        (c) => c.charCodeAt(0),
      );
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: bytes,
        }));
      if (!existing) created = subscription;
      const json = subscription.toJSON();
      const result = await client.rpc("register_push_subscription", {
        p_owner_id: userId,
        p_endpoint: subscription.endpoint,
        p_keys: json.keys,
        p_lang: lang,
      });
      if (result.error) throw result.error;
      if (getCloudClient() !== client)
        throw new Error(
          t(
            "Cloud configuration changed. Retry.",
            "Podešavanje oblaka je promijenjeno. Pokušaj ponovo.",
          ),
        );
      setPush(true);
      notify(
        t(
          "Device registered. Delivery also requires the configured reminder scheduler.",
          "Uređaj je registrovan. Dostava zahtijeva i podešen raspored podsjetnika.",
        ),
      );
    } catch (cause) {
      if (created) await created.unsubscribe().catch(() => false);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="panel-head">
        <h2>{t("Reminders you control", "Podsjetnici koje ti kontrolišeš")}</h2>
        <Bell size={20} />
      </div>
      {due.due.length > 0 && (
        <div className="notice" role="status">
          <Bell size={18} />
          <span>
            {due.due
              .map((kind) =>
                kind === "training"
                  ? t(
                      "A scheduled workout is waiting today.",
                      "Danas te čeka zakazani trening.",
                    )
                  : t(
                      "Today is your weigh-in day.",
                      "Danas je dan za mjerenje.",
                    ),
              )
              .join(" ")}
          </span>
        </div>
      )}
      <p className="muted">
        {t(
          "In-app reminders appear while this screen is open. For alerts with the app closed, export to your phone calendar or configure web push. iPhone web push requires a supported iOS version and an installed Home Screen app.",
          "Podsjetnici u aplikaciji se prikazuju dok je ovaj ekran otvoren. Za obavijesti dok je aplikacija zatvorena izvezi u kalendar ili podesi web push. iPhone web push zahtijeva podržanu iOS verziju i instaliranu aplikaciju na početnom ekranu.",
        )}
      </p>
      <div className="form-grid">
        <label className="check-label">
          <input
            type="checkbox"
            checked={draft.trainingReminders}
            onChange={(e) =>
              setDraft({ ...draft, trainingReminders: e.target.checked })
            }
          />
          {t("Scheduled workout reminders", "Podsjetnici za zakazane treninge")}
        </label>
        <label className="field">
          {t("Workout reminder time", "Vrijeme podsjetnika za trening")}
          <input
            type="time"
            value={draft.trainingTime}
            onChange={(e) =>
              setDraft({ ...draft, trainingTime: e.target.value })
            }
          />
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={draft.weighInReminders}
            onChange={(e) =>
              setDraft({ ...draft, weighInReminders: e.target.checked })
            }
          />
          {t("Weekly weigh-in reminder", "Sedmični podsjetnik za mjerenje")}
        </label>
        <label className="field">
          {t("Weigh-in time", "Vrijeme mjerenja")}
          <input
            type="time"
            value={draft.weighInTime}
            onChange={(e) =>
              setDraft({ ...draft, weighInTime: e.target.value })
            }
          />
        </label>
        <label className="field">
          {t("Weigh-in day", "Dan mjerenja")}
          <select
            value={draft.weighInDay}
            onChange={(e) =>
              setDraft({ ...draft, weighInDay: +e.target.value })
            }
          >
            {[
              "Sunday",
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
            ].map((name, index) => (
              <option key={name} value={index}>
                {lang === "bs"
                  ? [
                      "Nedjelja",
                      "Ponedjeljak",
                      "Utorak",
                      "Srijeda",
                      "Četvrtak",
                      "Petak",
                      "Subota",
                    ][index]
                  : name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("Time zone", "Vremenska zona")}
          <input
            value={draft.timezone}
            onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
            placeholder="Europe/Sarajevo"
          />
        </label>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row wrap">
        <button
          className="btn primary"
          disabled={busy}
          onClick={() => void persist()}
        >
          {t("Save reminders", "Sačuvaj podsjetnike")}
        </button>
        <button
          className="btn secondary"
          onClick={() => {
            const parsed = preferencesSchema.safeParse(draft);
            if (!parsed.success) {
              setError(
                t(
                  "Check reminder times and time zone.",
                  "Provjeri vrijeme podsjetnika i vremensku zonu.",
                ),
              );
              return;
            }
            const url = URL.createObjectURL(
              new Blob([calendarFile(parsed.data, state.schedules, lang)], {
                type: "text/calendar;charset=utf-8",
              }),
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = "snaga-reminders.ics";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          <Download size={16} />
          {t("Export calendar reminders", "Izvezi podsjetnike u kalendar")}
        </button>
      </div>
      <p className="muted small-text">
        <CalendarDays size={14} />{" "}
        {t(
          "Calendar exports are snapshots. Moving workouts or disabling reminders in Snaga does not update imported calendar events; remove/reimport them in your calendar app.",
          "Izvoz kalendara je snimak rasporeda. Pomjeranje treninga ili isključivanje u Snagi ne mijenja uvezene događaje; ukloni/ponovo uvezi ih u kalendaru.",
        )}
      </p>
      <div className="row wrap">
        <span className="badge">
          {t("Browser permission", "Dozvola preglednika")}: {permission}
        </span>
        <button
          className="btn secondary"
          disabled={busy}
          onClick={() => void togglePush(!push)}
        >
          {push
            ? t("Disable push on this device", "Isključi push na ovom uređaju")
            : t("Enable push on this device", "Uključi push na ovom uređaju")}
        </button>
      </div>
      <p className="muted small-text">
        {t(
          "No permission request or push subscription is made until you press Enable. Backend delivery is unavailable until VAPID keys, the Edge Function and its scheduler are configured.",
          "Dozvola ili push pretplata se ne traži prije pritiska na Uključi. Dostava nije dostupna dok se ne podese VAPID ključevi, Edge funkcija i raspored.",
        )}
      </p>
    </section>
  );
}
