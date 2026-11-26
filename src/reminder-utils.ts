import type { Preferences, Schedule } from "./domain";

export function reminderDateParts(now: Date, timezone: string) {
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
export function dueReminders(
  preferences: Preferences,
  schedules: Schedule[],
  measuredDates: string[],
  now: Date,
) {
  const local = reminderDateParts(now, preferences.timezone);
  const due: ("training" | "weighIn")[] = [];
  if (
    preferences.trainingReminders &&
    local.time >= preferences.trainingTime &&
    schedules.some((entry) => entry.date === local.date && !entry.sessionId)
  )
    due.push("training");
  if (
    preferences.weighInReminders &&
    local.day === preferences.weighInDay &&
    local.time >= preferences.weighInTime &&
    !measuredDates.includes(local.date)
  )
    due.push("weighIn");
  return { date: local.date, due };
}
export function calendarFile(
  preferences: Preferences,
  schedules: Schedule[],
  lang: "en" | "bs",
  now = new Date(),
) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Snaga//Private reminders//EN",
    "CALSCALE:GREGORIAN",
  ];
  function event(
    uid: string,
    date: string,
    time: string,
    title: string,
    description: string,
    rule?: string,
  ) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid}@snaga.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${preferences.timezone}:${date.replaceAll("-", "")}T${time.replace(":", "")}00`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${description}`,
      ...(rule ? [`RRULE:${rule}`] : []),
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${title}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  if (preferences.trainingReminders)
    for (const entry of schedules.filter((item) => !item.sessionId))
      event(
        `workout-${entry.id}`,
        entry.date,
        preferences.trainingTime,
        lang === "bs" ? "Snaga: vrijeme za trening" : "Snaga: time to train",
        lang === "bs"
          ? "Otvori svoj dnevnik treninga."
          : "Open your workout journal.",
      );
  if (preferences.weighInReminders) {
    const parts = reminderDateParts(now, preferences.timezone);
    const next = new Date(`${parts.date}T12:00:00Z`);
    let offset = (preferences.weighInDay - parts.day + 7) % 7;
    if (offset === 0 && parts.time >= preferences.weighInTime) offset = 7;
    next.setUTCDate(next.getUTCDate() + offset);
    event(
      "weekly-weigh-in",
      next.toISOString().slice(0, 10),
      preferences.weighInTime,
      lang === "bs" ? "Snaga: mjerenje težine" : "Snaga: weigh-in",
      lang === "bs"
        ? "Mjeri u sličnim uslovima."
        : "Measure under similar conditions.",
      "FREQ=WEEKLY",
    );
  }
  return [...lines, "END:VCALENDAR", ""].join("\r\n");
}
