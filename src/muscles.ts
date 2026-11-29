// Primary muscles per exercise: drives weekly hard-set volume and demo highlights.
export type Muscle =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "core";

export const muscleNames: Record<Muscle, [en: string, bs: string]> = {
  chest: ["Chest", "Prsa"],
  back: ["Back", "Leđa"],
  shoulders: ["Shoulders", "Ramena"],
  biceps: ["Biceps", "Biceps"],
  triceps: ["Triceps", "Triceps"],
  quads: ["Quads", "Kvadricepsi"],
  hamstrings: ["Hamstrings", "Zadnja loža"],
  glutes: ["Glutes", "Gluteusi"],
  calves: ["Calves", "Listovi"],
  core: ["Core", "Trup"],
};

export const exerciseMuscles: Record<string, Muscle[]> = {
  squat: ["quads", "glutes"],
  "split-squat": ["quads", "glutes"],
  "reverse-lunge": ["quads", "glutes"],
  "glute-bridge": ["glutes"],
  "single-bridge": ["glutes"],
  "push-up": ["chest", "triceps"],
  "knee-push-up": ["chest", "triceps"],
  "pike-push-up": ["shoulders", "triceps"],
  "calf-raise": ["calves"],
  "dead-bug": ["core"],
  plank: ["core"],
  "side-plank": ["core"],
  "db-goblet": ["quads", "glutes"],
  "db-split": ["quads", "glutes"],
  "db-lunge": ["quads", "glutes"],
  "db-rdl": ["hamstrings", "glutes"],
  "db-bridge": ["glutes"],
  "db-floor": ["chest", "triceps"],
  "db-row": ["back"],
  "db-one-row": ["back"],
  "db-press": ["shoulders", "triceps"],
  "db-lateral": ["shoulders"],
  "db-rear": ["shoulders"],
  "db-curl": ["biceps"],
  "db-hammer": ["biceps"],
  "db-triceps": ["triceps"],
  "db-calf": ["calves"],
  "bb-deadlift": ["glutes", "hamstrings", "back"],
  "bb-rdl": ["hamstrings", "glutes"],
  "bb-row": ["back"],
  "bb-curl": ["biceps"],
  "band-row": ["back"],
  "band-pull": ["shoulders"],
  "band-curl": ["biceps"],
  "band-rdl": ["hamstrings", "glutes"],
  "leg-press": ["quads", "glutes"],
  "leg-curl": ["hamstrings"],
  "chest-press": ["chest", "triceps"],
  "machine-row": ["back"],
  pulldown: ["back"],
  "leg-extension": ["quads"],
  "machine-shoulder": ["shoulders", "triceps"],
  "cable-fly": ["chest"],
  "db-incline": ["chest", "triceps"],
  "chest-row": ["back"],
  "pull-up": ["back", "biceps"],
  "cable-lateral": ["shoulders"],
  "reverse-pec-deck": ["shoulders"],
  "bayesian-curl": ["biceps"],
  "db-preacher": ["biceps"],
  "cable-triceps": ["triceps"],
  "skull-crusher": ["triceps"],
  "hack-squat": ["quads", "glutes"],
  "bb-squat": ["quads", "glutes"],
  "smith-squat": ["quads", "glutes"],
  bulgarian: ["quads", "glutes"],
  "walking-lunge": ["glutes", "quads"],
  "hip-abduction": ["glutes"],
  "back-extension": ["glutes", "hamstrings"],
  "hip-thrust": ["glutes"],
};
