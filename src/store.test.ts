import { describe, expect, it } from "vitest";
import { mergeBackup, parseBackup, serializeBackup } from "./store";

const measurement = {
  kind: "measurement" as const,
  id: "weight-1",
  data: { id: "weight-1", date: "2026-11-26", weight: 80, waist: null },
};
const backup = (records: unknown[]) =>
  JSON.stringify({
    format: "snaga",
    version: 1,
    exportedAt: "2026-11-26T12:00:00.000Z",
    records,
  });

describe("private versioned journal backups", () => {
  it("round-trips records without credentials or sync metadata", () => {
    const text = serializeBackup([measurement], "2026-11-26T12:00:00.000Z");
    expect(parseBackup(text)).toEqual([measurement]);
    expect(Object.keys(JSON.parse(text))).toEqual([
      "format",
      "version",
      "exportedAt",
      "records",
    ]);
  });
  it("validates every record before returning anything", () => {
    expect(() =>
      parseBackup(
        backup([
          measurement,
          {
            ...measurement,
            id: "bad",
            data: { ...measurement.data, id: "bad", weight: -1 },
          },
        ]),
      ),
    ).toThrow();
    expect(() =>
      parseBackup(backup([{ ...measurement, id: "different-id" }])),
    ).toThrow();
    expect(() => parseBackup("{broken")).toThrow();
    expect(() =>
      parseBackup(JSON.stringify({ format: "snaga", version: 2, records: [] })),
    ).toThrow();
  });
  it("deduplicates equal IDs but refuses different data with the same ID", () => {
    expect(parseBackup(backup([measurement, measurement]))).toEqual([
      measurement,
    ]);
    expect(() =>
      parseBackup(
        backup([
          measurement,
          { ...measurement, data: { ...measurement.data, weight: 81 } },
        ]),
      ),
    ).toThrow();
  });
  it("makes repeat restore idempotent and never overwrites existing data or tombstones", () => {
    const existing = [{ ...measurement, revision: 3 }];
    expect(mergeBackup(existing, [measurement])).toEqual([]);
    expect(mergeBackup([], [measurement])).toEqual([measurement]);
    expect(() =>
      mergeBackup(existing, [
        { ...measurement, data: { ...measurement.data, weight: 82 } },
      ]),
    ).toThrow();
    expect(() =>
      mergeBackup([{ ...measurement, data: null, revision: 4 }], [measurement]),
    ).toThrow();
    expect(existing[0].data.weight).toBe(80);
  });
  it("rejects unknown collections and auth-bearing backup envelopes", () => {
    expect(() =>
      parseBackup(backup([{ ...measurement, kind: "users" }])),
    ).toThrow();
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...JSON.parse(backup([])),
          access_token: "not-a-real-token",
        }),
      ),
    ).toThrow();
  });
});
