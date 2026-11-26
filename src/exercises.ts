import { type Profile, type Lang, type WorkoutSession, tr } from "./domain";

export type Pattern =
  | "squat"
  | "hinge"
  | "push"
  | "pull"
  | "shoulders"
  | "arms"
  | "calves"
  | "core";
export interface Exercise {
  id: string;
  name: string;
  nameBs: string;
  equipment: Profile["equipment"][number];
  pattern: Pattern;
  cue: string;
  cueBs: string;
  timed: boolean;
  convention: string;
  video: string;
  videoTitle?: string;
}
const catalogue: [
  string,
  string,
  string,
  Exercise["equipment"],
  Pattern,
  string,
  string,
  boolean?,
][] = [
  [
    "squat",
    "Bodyweight squat",
    "Čučanj bez opterećenja",
    "bodyweight",
    "squat",
    "Keep your whole foot planted; sit between your hips and use a comfortable depth.",
    "Cijelo stopalo ostaje na podu; spustite kukove između nogu do ugodne dubine.",
  ],
  [
    "split-squat",
    "Split squat",
    "Iskorak u mjestu",
    "bodyweight",
    "squat",
    "Use a staggered stance; lower the back knee and push through the front foot.",
    "Stanite u raskorak; spustite zadnje koljeno i odgurnite se prednjim stopalom.",
  ],
  [
    "reverse-lunge",
    "Reverse lunge",
    "Iskorak unazad",
    "bodyweight",
    "squat",
    "Step back under control; keep the front knee tracking over the foot.",
    "Zakoračite unazad kontrolisano; prednje koljeno prati smjer stopala.",
  ],
  [
    "glute-bridge",
    "Glute bridge",
    "Podizanje kukova",
    "bodyweight",
    "hinge",
    "Brace your trunk; squeeze the glutes without arching your lower back.",
    "Zategnite trup; stisnite gluteuse bez izvijanja donjeg dijela leđa.",
  ],
  [
    "single-bridge",
    "Single-leg glute bridge",
    "Podizanje kukova jednom nogom",
    "bodyweight",
    "hinge",
    "Keep your pelvis level; lift with the planted leg, not your lower back.",
    "Držite karlicu ravno; podižite se oslonjenom nogom, ne donjim leđima.",
  ],
  [
    "push-up",
    "Push-up",
    "Sklek",
    "bodyweight",
    "push",
    "Keep a straight trunk; lower your chest between your hands with elbows slightly tucked.",
    "Držite trup ravno; spustite prsa između dlanova uz blago privučene laktove.",
  ],
  [
    "knee-push-up",
    "Knee push-up",
    "Sklek na koljenima",
    "bodyweight",
    "push",
    "Keep a straight line from knees to shoulders; lower the chest, not just your head.",
    "Držite ravnu liniju od koljena do ramena; spuštajte prsa, ne samo glavu.",
  ],
  [
    "pike-push-up",
    "Pike push-up",
    "Sklek s podignutim kukovima",
    "bodyweight",
    "shoulders",
    "Raise your hips; bend the elbows and lower your head between your hands without forcing depth.",
    "Podignite kukove; savijte laktove i spustite glavu između dlanova bez forsiranja dubine.",
  ],
  [
    "calf-raise",
    "Standing calf raise",
    "Podizanje na prste",
    "bodyweight",
    "calves",
    "Rise onto the balls of the feet; pause, then lower slowly. Use a wall for balance.",
    "Podignite se na prednji dio stopala; zastanite pa se spustite polako. Zid koristite za ravnotežu.",
  ],
  [
    "dead-bug",
    "Dead bug",
    "Mrtva buba",
    "bodyweight",
    "core",
    "Exhale and brace; extend opposite arm and leg only as far as your back stays steady.",
    "Izdahnite i zategnite trup; ispružite suprotnu ruku i nogu dok leđa ostaju mirna.",
  ],
  [
    "plank",
    "Forearm plank",
    "Plank na podlakticama",
    "bodyweight",
    "core",
    "Keep ribs down and breathe; stop before the lower back sags.",
    "Spustite rebra i dišite; završite prije propadanja donjih leđa.",
    true,
  ],
  [
    "side-plank",
    "Side plank",
    "Bočni plank",
    "bodyweight",
    "core",
    "Stack shoulder above elbow and keep hips lifted; use knees if needed.",
    "Rame je iznad lakta, kukovi podignuti; po potrebi oslonite koljena.",
    true,
  ],
  [
    "db-goblet",
    "Goblet squat",
    "Goblet čučanj",
    "dumbbells",
    "squat",
    "Hold one dumbbell at your chest; keep feet planted and knees tracking with toes.",
    "Držite bučicu uz prsa; stopala su na podu, koljena prate prste.",
  ],
  [
    "db-split",
    "Dumbbell split squat",
    "Iskorak u mjestu s bučicama",
    "dumbbells",
    "squat",
    "Hold dumbbells by your sides; lower vertically and keep your front foot planted.",
    "Bučice su uz tijelo; spuštajte se uspravno uz prednje stopalo na podu.",
  ],
  [
    "db-lunge",
    "Dumbbell reverse lunge",
    "Iskorak unazad s bučicama",
    "dumbbells",
    "squat",
    "Step back gently and drive up through the front leg without bouncing.",
    "Zakoračite unazad i podignite se prednjom nogom bez poskakivanja.",
  ],
  [
    "db-rdl",
    "Dumbbell Romanian deadlift",
    "Rumunsko mrtvo dizanje s bučicama",
    "dumbbells",
    "hinge",
    "Soften knees, push hips back and keep weights close; stop before your back rounds.",
    "Blago savijte koljena, gurajte kukove nazad i držite bučice blizu; stanite prije zaobljenja leđa.",
  ],
  [
    "db-bridge",
    "Dumbbell glute bridge",
    "Podizanje kukova s bučicom",
    "dumbbells",
    "hinge",
    "Secure a padded dumbbell across your hips; lift with glutes and keep ribs down.",
    "Stabilno postavite podstavljenu bučicu na kukove; podižite gluteusima uz spuštena rebra.",
  ],
  [
    "db-floor",
    "Dumbbell floor press",
    "Potisak bučicama na podu",
    "dumbbells",
    "push",
    "Lie on the floor; lower until upper arms touch gently, then press with wrists stacked.",
    "Lezite na pod; nadlaktice lagano dodiruju pod, zatim potisnite uz ravne zglobove.",
  ],
  [
    "db-row",
    "Dumbbell bent-over row",
    "Veslanje bučicama u pretklonu",
    "dumbbells",
    "pull",
    "Hinge at the hips with a steady back; pull elbows toward hips without jerking.",
    "Nagnite se iz kukova uz mirna leđa; vucite laktove prema kukovima bez trzaja.",
  ],
  [
    "db-one-row",
    "One-arm dumbbell row",
    "Jednoručno veslanje bučicom",
    "dumbbells",
    "pull",
    "Brace your free hand on your thigh; row without rotating your trunk.",
    "Slobodnu ruku oslonite na bedro; veslajte bez rotacije trupa.",
  ],
  [
    "db-press",
    "Standing dumbbell overhead press",
    "Potisak bučicama iznad glave",
    "dumbbells",
    "shoulders",
    "Brace your abdomen; press overhead without leaning back, using pain-free range.",
    "Zategnite stomak; potisnite iznad glave bez naginjanja unazad u bezbolnom opsegu.",
  ],
  [
    "db-lateral",
    "Dumbbell lateral raise",
    "Bočno podizanje bučica",
    "dumbbells",
    "shoulders",
    "Use light weights and soft elbows; raise toward shoulder height without swinging.",
    "Koristite lagane bučice i blago savijene laktove; podignite do ramena bez zamaha.",
  ],
  [
    "db-rear",
    "Dumbbell reverse fly",
    "Obrnuto letenje bučicama",
    "dumbbells",
    "shoulders",
    "Hinge with a stable trunk; open arms out using light loads without shrugging.",
    "Nagnite se uz stabilan trup; širite ruke s malim opterećenjem bez podizanja ramena.",
  ],
  [
    "db-curl",
    "Dumbbell curl",
    "Biceps pregib bučicama",
    "dumbbells",
    "arms",
    "Keep elbows near your sides and lower slowly; do not swing your torso.",
    "Laktovi su uz tijelo; spuštajte polako bez zamaha trupom.",
  ],
  [
    "db-hammer",
    "Hammer curl",
    "Čekić pregib",
    "dumbbells",
    "arms",
    "Keep palms facing inward and wrists neutral; bend only at the elbows.",
    "Dlanovi su prema unutra, zglobovi ravni; pokret dolazi iz laktova.",
  ],
  [
    "db-triceps",
    "Dumbbell overhead triceps extension",
    "Triceps opružanje bučicom iznad glave",
    "dumbbells",
    "arms",
    "Hold one manageable dumbbell securely; bend elbows without flaring or arching the back.",
    "Sigurno držite jednu laganu bučicu; savijajte laktove bez širenja i izvijanja leđa.",
  ],
  [
    "db-calf",
    "Dumbbell calf raise",
    "Podizanje na prste s bučicom",
    "dumbbells",
    "calves",
    "Hold one dumbbell and use the other hand for balance; pause at the top.",
    "Držite jednu bučicu, drugom rukom održavajte ravnotežu; zastanite na vrhu.",
  ],
  [
    "bb-deadlift",
    "Barbell deadlift",
    "Mrtvo dizanje šipkom",
    "barbell",
    "hinge",
    "Use plates that place the bar at mid-shin; brace, keep it close and push the floor away.",
    "Ploče postavljaju šipku do sredine potkoljenice; zategnite trup, držite šipku blizu i odgurnite pod.",
  ],
  [
    "bb-rdl",
    "Barbell Romanian deadlift",
    "Rumunsko mrtvo dizanje šipkom",
    "barbell",
    "hinge",
    "Start standing with a safely lifted bar; push hips back with soft knees and a steady spine.",
    "Počnite stojeći sa sigurno podignutom šipkom; gurajte kukove nazad uz blaga koljena i mirnu kičmu.",
  ],
  [
    "bb-row",
    "Barbell bent-over row",
    "Veslanje šipkom u pretklonu",
    "barbell",
    "pull",
    "Brace in a hip hinge; row toward the lower ribs without using a hip thrust.",
    "Zategnite trup u pretklonu; vucite do donjih rebara bez trzaja kukovima.",
  ],
  [
    "bb-curl",
    "Barbell curl",
    "Biceps pregib šipkom",
    "barbell",
    "arms",
    "Use a comfortable grip; keep elbows still and avoid leaning back.",
    "Koristite ugodan hvat; laktovi miruju, bez naginjanja unazad.",
  ],
  [
    "band-row",
    "Seated band row around feet",
    "Sjedeće veslanje trakom oko stopala",
    "bands",
    "pull",
    "Check the band for tears and loop securely around shoe soles; pull without aiming a slipping band at your face.",
    "Provjerite traku i sigurno je obuhvatite oko đonova; vucite tako da klizanje trake ne ugrozi lice.",
  ],
  [
    "band-pull",
    "Band pull-apart",
    "Razvlačenje elastične trake",
    "bands",
    "shoulders",
    "Hold a light band at chest height; spread arms without shrugging or forcing your shoulders.",
    "Laganu traku držite u visini prsa; širite ruke bez podizanja ili forsiranja ramena.",
  ],
  [
    "band-curl",
    "Standing band curl",
    "Biceps pregib trakom",
    "bands",
    "arms",
    "Stand securely on the middle of an intact band; curl with elbows near your sides.",
    "Stabilno stanite na sredinu neoštećene trake; pregib radite s laktovima uz tijelo.",
  ],
  [
    "band-rdl",
    "Band Romanian deadlift",
    "Rumunsko mrtvo dizanje s trakom",
    "bands",
    "hinge",
    "Stand securely on the band; hinge back and stand tall without snapping the band.",
    "Stabilno stanite na traku; pomjerite kukove nazad pa se uspravite bez trzaja.",
  ],
  [
    "leg-press",
    "Machine leg press",
    "Nožni potisak na spravi",
    "machines",
    "squat",
    "Adjust the seat; keep hips supported, use a comfortable depth and never bounce at the bottom.",
    "Podesite sjedište; kukovi ostaju oslonjeni, dubina ugodna, bez odbijanja na dnu.",
  ],
  [
    "leg-curl",
    "Seated leg curl",
    "Sjedeći pregib nogu",
    "machines",
    "hinge",
    "Align knees with the machine pivot; curl slowly while keeping hips on the seat.",
    "Poravnajte koljena s osovinom sprave; savijajte polako uz kukove na sjedištu.",
  ],
  [
    "chest-press",
    "Machine chest press",
    "Potisak za prsa na spravi",
    "machines",
    "push",
    "Set handles near mid-chest; keep shoulder blades supported and press without shrugging.",
    "Ručke podesite u visini sredine prsa; lopatice su oslonjene, bez podizanja ramena.",
  ],
  [
    "machine-row",
    "Seated machine row",
    "Sjedeće veslanje na spravi",
    "machines",
    "pull",
    "Adjust support and reach; pull elbows back without rocking your torso.",
    "Podesite oslonac i dohvat; povucite laktove nazad bez ljuljanja trupa.",
  ],
  [
    "pulldown",
    "Lat pulldown",
    "Povlačenje na lat spravi",
    "machines",
    "pull",
    "Secure thigh pads; pull toward upper chest, not behind the neck, without swinging.",
    "Učvrstite oslonac za bedra; vucite prema gornjim prsima, ne iza vrata, bez zamaha.",
  ],
  [
    "leg-extension",
    "Leg extension",
    "Opružanje nogu na spravi",
    "machines",
    "squat",
    "Align knees with the pivot and shin pad above ankles; extend smoothly without kicking.",
    "Koljena poravnajte s osovinom, valjak iznad članaka; opružajte glatko bez udarca.",
  ],
  [
    "machine-shoulder",
    "Machine shoulder press",
    "Potisak za ramena na spravi",
    "machines",
    "shoulders",
    "Set handles to a comfortable height; keep your back supported and do not force the bottom range.",
    "Ručke podesite na ugodnu visinu; leđa su oslonjena, ne forsirajte donji opseg.",
  ],
];
const verifiedVideos: Record<string, { url: string; title: string }> = {
  "bb-rdl": {
    url: "https://www.youtube.com/watch?v=_oyxCn2iSjU",
    title: "HOW TO DO ROMANIAN DEADLIFTS",
  },
  "db-rdl": {
    url: "https://www.youtube.com/watch?v=_oyxCn2iSjU",
    title: "HOW TO DO ROMANIAN DEADLIFTS",
  },
  "bb-deadlift": {
    url: "https://www.youtube.com/watch?v=VL5Ab0T07e4",
    title: "Conventional deadlift — Jeff Nippard",
  },
};
export const exercises: Exercise[] = catalogue.map(
  ([id, name, nameBs, equipment, pattern, cue, cueBs, timed]) => ({
    id,
    name,
    nameBs,
    equipment,
    pattern,
    cue,
    cueBs,
    timed: !!timed,
    convention: timed
      ? "Seconds (per side if unilateral) / Sekunde (po strani za jednostrane vježbe)"
      : equipment === "bodyweight"
        ? "Bodyweight; unilateral reps per side / Vlastita težina; jednostrano po strani"
        : equipment === "dumbbells"
          ? [
              "db-goblet",
              "db-bridge",
              "db-triceps",
              "db-calf",
              "db-one-row",
            ].includes(id)
            ? "kg for ONE dumbbell / kg za JEDNU bučicu"
            : "kg per dumbbell; unilateral reps per side / kg po bučici; jednostrano po strani"
          : equipment === "barbell"
            ? "Total kg including bar / Ukupno kg sa šipkom"
            : equipment === "bands"
              ? "kg = 0; record band in notes / kg = 0; traku upišite u bilješke"
              : "Displayed machine kg / kg prikazani na spravi",
    video:
      verifiedVideos[id]?.url ??
      `https://www.youtube.com/results?search_query=${encodeURIComponent(`Jeff Nippard ${name} technique`)}`,
    videoTitle: verifiedVideos[id]?.title,
  }),
);
export const exerciseName = (
  exercise: Pick<Exercise, "name" | "nameBs">,
  lang: Lang,
) => (lang === "bs" ? exercise.nameBs : exercise.name);
export const equipmentName = (value: Exercise["equipment"], lang: Lang) =>
  ({
    bodyweight: tr(lang, "Bodyweight", "Vlastita težina"),
    dumbbells: tr(lang, "Dumbbells", "Bučice"),
    barbell: tr(lang, "Barbell", "Šipka"),
    bands: tr(lang, "Bands", "Trake"),
    machines: tr(lang, "Machines", "Sprave"),
  })[value];
export function availableExercises(
  profile: Profile,
  location: Profile["location"],
) {
  const equipment =
    (location === "home" ? profile.homeEquipment : profile.gymEquipment) ??
    profile.equipment;
  return exercises.filter(
    (e) =>
      (e.equipment === "bodyweight" || equipment.includes(e.equipment)) &&
      (location === "gym" || e.equipment !== "machines"),
  );
}
export interface ProgramExercise {
  exercise: Exercise;
  sets: number;
  min: number;
  max: number;
  rest: number;
  rir: number;
}
export interface ProgramDay {
  name: string;
  nameBs: string;
  exercises: ProgramExercise[];
  missingPull: boolean;
  estimatedMinutes: number;
}
export function buildProgram(
  profile: Profile,
  location: Profile["location"],
): ProgramDay[] {
  const available = availableExercises(profile, location);
  const pick = (pattern: Pattern, offset = 0) => {
    const choices = available
      .filter((e) => e.pattern === pattern)
      .sort(
        (a, b) =>
          Number(a.equipment === "bodyweight") -
          Number(b.equipment === "bodyweight"),
      );
    return choices.length ? choices[offset % choices.length] : undefined;
  };
  const short = profile.minutes < 30;
  const count = profile.minutes < 20 ? 2 : 3;
  const rotation: Pattern[] = [
    "squat",
    "push",
    "hinge",
    "pull",
    "core",
    "shoulders",
    "squat",
    "pull",
    "hinge",
    "push",
    "calves",
    "arms",
  ];
  const layouts: Pattern[][] = short
    ? Array.from({ length: profile.days }, (_, i) =>
        Array.from(
          { length: count },
          (_, j) => rotation[(i * count + j) % rotation.length],
        ),
      )
    : profile.days <= 3
      ? Array.from({ length: profile.days }, (): Pattern[] => [
          "squat",
          "push",
          "pull",
          "hinge",
          "core",
        ])
      : profile.days <= 5
        ? Array.from({ length: profile.days }, (_, i): Pattern[] =>
            i % 2 === 0
              ? ["push", "pull", "shoulders", "arms"]
              : ["squat", "hinge", "calves", "core"],
          )
        : Array.from({ length: 6 }, (_, i): Pattern[] =>
            i % 3 === 0
              ? ["push", "shoulders", "arms"]
              : i % 3 === 1
                ? ["pull", "pull", "arms", "core"]
                : ["squat", "hinge", "calves", "core"],
          );
  return layouts.map((patterns, index) => {
    const entries: ProgramExercise[] = patterns
      .flatMap((pattern, i) => {
        const exercise = pick(
          pattern,
          index + patterns.slice(0, i).filter((p) => p === pattern).length,
        );
        if (!exercise) return [];
        const strength =
          profile.goals.includes("strength") &&
          ["squat", "hinge", "push", "pull"].includes(pattern) &&
          !["bodyweight", "bands"].includes(exercise.equipment) &&
          !["leg-curl", "leg-extension"].includes(exercise.id);
        return [
          {
            exercise,
            sets: profile.experience === "beginner" || short ? 2 : 3,
            min: exercise.timed
              ? 20
              : strength
                ? profile.experience === "beginner"
                  ? 6
                  : 4
                : 8,
            max: exercise.timed
              ? 40
              : strength
                ? profile.experience === "beginner"
                  ? 8
                  : 6
                : 12,
            rest: strength
              ? 150
              : ["core", "arms", "calves", "shoulders"].includes(pattern)
                ? 60
                : 120,
            rir:
              profile.experience === "beginner" || profile.goals.includes("fat")
                ? 3
                : 2,
          },
        ];
      })
      .filter(
        (entry, i, entries) =>
          entries.findIndex(
            (other) => other.exercise.id === entry.exercise.id,
          ) === i,
      );
    // Includes three minutes of easy warm-up, practice/setup per movement and between-set rests.
    let estimatedMinutes = Math.ceil(
      3 +
        entries.reduce(
          (sum, e) => sum + e.sets * 0.8 + ((e.sets - 1) * e.rest) / 60 + 1,
          0,
        ),
    );
    if (estimatedMinutes > profile.minutes) {
      entries.forEach((entry) => {
        entry.sets = 2;
      });
      estimatedMinutes = Math.ceil(
        3 +
          entries.reduce(
            (sum, e) => sum + e.sets * 0.8 + ((e.sets - 1) * e.rest) / 60 + 1,
            0,
          ),
      );
    }
    return {
      name: short
        ? `Express ${index + 1}`
        : profile.days <= 3
          ? `Full body ${index + 1}`
          : profile.days <= 5
            ? `${index % 2 === 0 ? "Upper" : "Lower"} ${Math.floor(index / 2) + 1}`
            : `${["Push", "Pull", "Legs"][index % 3]} ${Math.floor(index / 3) + 1}`,
      nameBs: short
        ? `Kratki trening ${index + 1}`
        : profile.days <= 3
          ? `Cijelo tijelo ${index + 1}`
          : profile.days <= 5
            ? `${index % 2 === 0 ? "Gornji" : "Donji"} dio ${Math.floor(index / 2) + 1}`
            : `${["Potisci", "Povlačenja", "Noge"][index % 3]} ${Math.floor(index / 3) + 1}`,
      missingPull: patterns.includes("pull") && !pick("pull"),
      exercises: entries,
      estimatedMinutes,
    };
  });
}
export function previousExercise(
  sessions: WorkoutSession[],
  session: WorkoutSession,
  exerciseId: string,
) {
  return sessions
    .filter(
      (s) =>
        s.id !== session.id && s.finishedAt && s.startedAt < session.startedAt,
    )
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((s) =>
      s.exercises.filter(
        (e) =>
          e.exerciseId === exerciseId &&
          !e.skipped &&
          e.sets.some((set) => set.done && !set.warmup),
      ),
    )
    .at(0);
}
// Only actual, comparable work sets at a recorded effort qualify; never infer strength from an empty log.
export function readyToProgress(
  sessions: WorkoutSession[],
  exerciseId: string,
  convention: string,
  target: string,
  maxReps: number,
): boolean {
  const records = sessions
    .filter((s) => s.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((s) => {
      const entry = s.exercises.find(
        (e) => e.exerciseId === exerciseId && !e.skipped,
      );
      return entry ? [entry] : [];
    })
    .slice(0, 2);
  if (
    records.length !== 2 ||
    records.some((e) => e.convention !== convention || e.target !== target)
  )
    return false;
  const sets = records.map((e) => e.sets.filter((s) => !s.warmup));
  return (
    sets[0].length >= 2 &&
    sets[0].length === sets[1].length &&
    sets.every((group) =>
      group.every(
        (s) =>
          s.done &&
          s.seconds === 0 &&
          s.load > 0 &&
          s.reps >= maxReps &&
          s.rir !== null &&
          s.rir >= 2 &&
          s.load === sets[0][0].load,
      ),
    )
  );
}
