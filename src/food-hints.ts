export function needsProteinHint(
  meal: "breakfast" | "lunch" | "dinner" | "snack",
  entryCount: number,
  protein: number,
) {
  return meal !== "snack" && entryCount > 0 && protein < 25;
}
