import { describe, it, expect } from "vitest";
import { preferencesSchema } from "./domain";
import { calendarFile, dueReminders, reminderDateParts } from "./reminder-utils";
const preferences = preferencesSchema.parse({
  id: "preferences",
  trainingReminders: true,
  weighInReminders: true,
  trainingTime: "18:00",
  weighInTime: "08:00",
  weighInDay: 1,
  timezone: "Europe/Sarajevo",
});
const schedule = {
  id: "scheduled",
  date: "2026-11-23",
  dayIndex: 0,
  location: "home" as const,
  sessionId: null,
};
describe("reminders respect local dates and completion", () => {
  it("does not announce training before its time and stops after session linkage", () => {
    expect(
      dueReminders(
        preferences,
        [schedule],
        [],
        new Date("2026-11-23T16:59:00Z"),
      ).due,
    ).toEqual(["weighIn"]);
    expect(
      dueReminders(
        preferences,
        [schedule],
        [],
        new Date("2026-11-23T17:00:00Z"),
      ).due,
    ).toEqual(["training", "weighIn"]);
    expect(
      dueReminders(
        preferences,
        [{ ...schedule, sessionId: "workout" }],
        ["2026-11-23"],
        new Date("2026-11-23T18:00:00Z"),
      ).due,
    ).toEqual([]);
  });
  it("uses the selected timezone across the midnight boundary and rejects invalid settings", () => {
    expect(
      reminderDateParts(new Date("2026-11-23T23:30:00Z"), "Europe/Sarajevo")
        .date,
    ).toBe("2026-11-24");
    expect(
      preferencesSchema.safeParse({ ...preferences, trainingTime: "25:00" })
        .success,
    ).toBe(false);
    expect(
      preferencesSchema.safeParse({ ...preferences, timezone: "Made/Up" })
        .success,
    ).toBe(false);
  });
  it("exports pending sessions once and a weekly weigh-in with a timezone", () => {
    const text = calendarFile(
      preferences,
      [schedule, { ...schedule, id: "done", sessionId: "finished" }],
      "en",
      new Date("2026-11-23T09:00:00Z"),
    );
    expect(text).toContain("DTSTART;TZID=Europe/Sarajevo:20261123T180000");
    expect(text).toContain("DTSTART;TZID=Europe/Sarajevo:20261130T080000");
    expect(text).toContain("RRULE:FREQ=WEEKLY");
    expect(text).not.toContain("workout-done");
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});
