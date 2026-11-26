import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { z } from "npm:zod@3";
const preferences = z.object({
  trainingReminders: z.boolean(),
  weighInReminders: z.boolean(),
  trainingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weighInTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weighInDay: z.number().int().min(0).max(6),
  timezone: z.string().max(100),
});
const pushEndpoint =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.apple\.com)\/[^\s#]+$/;

function clock(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    time: `${value("hour")}:${value("minute")}`,
    day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      value("weekday"),
    ),
  };
}
Deno.serve(async (request) => {
  const secret = Deno.env.get("REMINDER_CRON_SECRET");
  if (
    !secret ||
    request.method !== "POST" ||
    request.headers.get("authorization") !== `Bearer ${secret}`
  )
    return new Response("Unauthorized", { status: 401 });
  const url = Deno.env.get("SUPABASE_URL"),
    key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    publicKey = Deno.env.get("VAPID_PUBLIC_KEY"),
    privateKey = Deno.env.get("VAPID_PRIVATE_KEY"),
    subject = Deno.env.get("VAPID_SUBJECT");
  if (!url || !key || !publicKey || !privateKey || !subject)
    return new Response("Reminder server not configured", { status: 503 });
  webpush.setVapidDetails(subject, publicKey, privateKey);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const now = new Date();
  let sent = 0,
    failed = 0;
  try {
    for (let offset = 0; ; offset += 100) {
      const { data: subscriptions, error } = await client
        .from("push_subscriptions")
        .select("owner_id,endpoint,keys,lang")
        .order("endpoint")
        .range(offset, offset + 99);
      if (error) throw error;
      for (const subscription of subscriptions ?? []) {
        const { data: records, error: readError } = await client
          .from("journal_records")
          .select("kind,data")
          .eq("owner_id", subscription.owner_id)
          .in("kind", ["preferences", "schedule", "measurement"]);
        if (
          !pushEndpoint.test(subscription.endpoint) ||
          typeof subscription.keys?.p256dh !== "string" ||
          typeof subscription.keys?.auth !== "string"
        )
          continue;
        if (readError) {
          failed++;
          continue;
        }
        const parsed = preferences.safeParse(
          records?.find(
            (record) => record.kind === "preferences" && record.data,
          )?.data,
        );
        if (!parsed.success) continue;
        const prefs = parsed.data;
        let local;
        try {
          local = clock(now, prefs.timezone);
        } catch {
          continue;
        }
        const kinds: string[] = [];
        if (
          prefs.trainingReminders &&
          local.time >= prefs.trainingTime &&
          records?.some(
            (record) =>
              record.kind === "schedule" &&
              record.data?.date === local.date &&
              !record.data.sessionId,
          )
        )
          kinds.push("training");
        if (
          prefs.weighInReminders &&
          local.day === prefs.weighInDay &&
          local.time >= prefs.weighInTime &&
          !records?.some(
            (record) =>
              record.kind === "measurement" && record.data?.date === local.date,
          )
        )
          kinds.push("weighIn");
        for (const kind of kinds) {
          const row = {
            owner_id: subscription.owner_id,
            endpoint: subscription.endpoint,
            local_date: local.date,
            kind,
          };
          const { error: claimError } = await client
            .from("reminder_deliveries")
            .insert(row);
          if (claimError) {
            if (claimError.code !== "23505") failed++;
            continue;
          }
          const bs = subscription.lang === "bs";
          const payload = JSON.stringify({
            title: bs ? "Snaga podsjetnik" : "Snaga reminder",
            body:
              kind === "training"
                ? bs
                  ? "Danas imaš zakazani trening. Otvori svoj dnevnik."
                  : "You have a workout scheduled today. Open your journal."
                : bs
                  ? "Vrijeme je za sedmično mjerenje težine."
                  : "Time for your weekly weigh-in.",
            tag: `snaga-${kind}-${local.date}`,
            path: kind === "training" ? "/#train" : "/#progress",
          });
          try {
            await webpush.sendNotification(
              { endpoint: subscription.endpoint, keys: subscription.keys },
              payload,
              { TTL: 3600, timeout: 10000 },
            );
            sent++;
          } catch (error) {
            failed++;
            const status =
              error && typeof error === "object" && "statusCode" in error
                ? error.statusCode
                : undefined;
            if (status === 404 || status === 410)
              await client
                .from("push_subscriptions")
                .delete()
                .eq("endpoint", subscription.endpoint);
            else await client.from("reminder_deliveries").delete().match(row);
          }
        }
      }
      if (!subscriptions || subscriptions.length < 100) break;
    }
    return Response.json({ sent, failed });
  } catch {
    return Response.json(
      { error: "Reminder processing failed", sent, failed },
      { status: 500 },
    );
  }
});
