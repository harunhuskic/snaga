import { type Preferences, type Profile, type Lang, type WorkoutSession, tr } from "./domain";
import { videoGuides } from "./video-guides";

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
  video?: string;
  videoTitle?: string;
  videoCreator?: string;
  /** Picked automatically by generated programs; library-only exercises are opt-in substitutes. */
  auto: boolean;
  /** Jeff Nippard's published ranking for this exact movement, if one exists. */
  tier?: { rank: string; title: string; url: string };
}
// Jeff Nippard's "Best and Worst … Exercises" ranking videos (titles checked via YouTube oEmbed, 2026-11-27).
const tierLists = {
  chest: ["fGm-ef-4PVk", "The Best And Worst Chest Exercises (Ranked By Science)"],
  back: ["jLvqKgW-_G8", "The Best And Worst Back Exercises (Ranked By Science)"],
  shoulders: ["SgyUoY0IZ7A", "The Best And Worst Shoulder Exercises"],
  biceps: ["GNO4OtYoCYk", "The Best And Worst Biceps Exercises"],
  triceps: ["OpRMRhr0Ycc", "The Best & Worst TRICEPS Exercises (Ranked Using Science)"],
  quads: ["kIXcoivzGf8", "The Best & Worst QUAD Exercises (Ranked Using Science)"],
  glutes: ["3ryh7PNhz3E", "The Best & Worst Glute Exercises (According To Science)"],
} as const;
// [rank, list, timestamp seconds]; only exact movement matches are ranked.
const tiers: Record<string, [string, keyof typeof tierLists, number?]> = {
  "chest-press": ["S+", "chest", 274],
  "cable-fly": ["S", "chest", 649],
  "db-incline": ["A", "chest", 255],
  "push-up": ["C", "chest"],
  "db-floor": ["C", "chest"],
  pulldown: ["S", "back", 217],
  "machine-row": ["S", "back", 561],
  "chest-row": ["S", "back", 532],
  "pull-up": ["A", "back", 195],
  "db-one-row": ["A", "back"],
  "bb-row": ["B", "back"],
  "machine-shoulder": ["A+", "shoulders", 348],
  "cable-lateral": ["S", "shoulders", 476],
  "reverse-pec-deck": ["S", "shoulders", 626],
  "db-lateral": ["B", "shoulders"],
  "db-rear": ["B", "shoulders"],
  "bayesian-curl": ["S+", "biceps", 626],
  "db-preacher": ["S", "biceps", 264],
  "db-curl": ["A", "biceps"],
  "db-hammer": ["A", "biceps"],
  "bb-curl": ["B", "biceps"],
  "cable-triceps": ["S+", "triceps", 192],
  "skull-crusher": ["S", "triceps", 410],
  "hack-squat": ["S+", "quads", 275],
  "bb-squat": ["S", "quads", 117],
  "smith-squat": ["S", "quads", 323],
  bulgarian: ["S", "quads", 574],
  "leg-press": ["A", "quads"],
  "leg-extension": ["A", "quads"],
  "db-goblet": ["B", "quads"],
  "reverse-lunge": ["B", "quads"],
  "db-lunge": ["B", "quads"],
  "walking-lunge": ["S", "glutes", 564],
  "hip-abduction": ["S", "glutes", 499],
  "back-extension": ["S", "glutes", 727],
  "bb-rdl": ["A", "glutes", 700],
  "hip-thrust": ["B", "glutes", 121],
  "glute-bridge": ["B", "glutes"],
  "bb-deadlift": ["B", "glutes"],
};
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
// Top-ranked movements from Jeff Nippard's tier lists; library and substitution only, so existing generated programs never change.
const libraryCatalogue: typeof catalogue = [
  ["cable-fly", "Seated cable pec fly", "Sjedeće razvlačenje za prsa na sajli", "machines", "push",
    "Set handles slightly behind your torso; keep a soft elbow bend and bring your hands together in front of your chest.",
    "Ručke postavite malo iza trupa; laktovi su blago savijeni, a ruke spojite ispred prsa."],
  ["db-incline", "Incline dumbbell press", "Potisak bučicama na kosoj klupi", "dumbbells", "push",
    "Set the bench to about 30–45°; lower the dumbbells beside your chest under control and press up.",
    "Klupu postavite na oko 30–45°; kontrolisano spustite bučice uz prsa i potisnite gore."],
  ["chest-row", "Chest-supported dumbbell row", "Veslanje bučicama uz oslonac za prsa", "dumbbells", "pull",
    "Lie face down on an incline bench; row the dumbbells toward your hips and lower them fully.",
    "Lezite potrbuške na kosu klupu; veslajte bučice prema kukovima i spustite ih do kraja."],
  ["pull-up", "Neutral-grip pull-up", "Zgib neutralnim hvatom", "bodyweight", "pull",
    "Needs a secure bar with parallel handles; start from a full hang and pull your chest toward the handles. Use assistance if needed.",
    "Potrebna je sigurna šipka s paralelnim ručkama; krenite iz punog visa i povucite prsa prema ručkama. Po potrebi koristite pomoć."],
  ["cable-lateral", "Cable lateral raise", "Odručenje na sajli", "machines", "shoulders",
    "Stand side-on to a low pulley; raise the handle out to the side to about shoulder height without shrugging.",
    "Stanite bočno uz donju sajlu; podignite ručku u stranu do visine ramena bez podizanja ramena."],
  ["reverse-pec-deck", "Reverse pec deck", "Obrnuti pec deck", "machines", "shoulders",
    "Chest on the pad with handles at shoulder height; sweep your arms back and out without shrugging.",
    "Prsa su na jastuku, ručke u visini ramena; vodite ruke unazad i u stranu bez podizanja ramena."],
  ["bayesian-curl", "Bayesian cable curl", "Bayesian pregib na sajli", "machines", "arms",
    "Face away from a low pulley with the arm slightly behind you; curl without letting the elbow drift forward.",
    "Okrenite se leđima donjoj sajli, ruka je malo iza tijela; savijajte bez pomjeranja lakta naprijed."],
  ["db-preacher", "45° dumbbell preacher curl", "Scott pregib bučicom na 45°", "dumbbells", "arms",
    "Rest the back of your upper arm on a 45° pad; lower until the elbow is almost straight, then curl.",
    "Nadlakticu oslonite na jastuk od 45°; spuštajte dok lakat nije skoro ispružen, pa savijte."],
  ["cable-triceps", "Overhead cable triceps extension", "Ekstenzija tricepsa iznad glave na sajli", "machines", "arms",
    "Face away from the pulley with elbows beside your head; extend forward and up, then let your hands travel back into a deep stretch.",
    "Okrenite se leđima sajli, laktovi su uz glavu; ispružite ruke naprijed i gore, pa ih vratite nazad u duboko istezanje."],
  ["skull-crusher", "EZ-bar skull crusher", "Francuski potisak EZ šipkom", "barbell", "arms",
    "Lie on a flat bench; bend your elbows to lower the bar behind your forehead, then extend without flaring.",
    "Lezite na ravnu klupu; savijanjem laktova spustite šipku iza čela, pa ispružite bez širenja laktova."],
  ["hack-squat", "Hack squat", "Hack čučanj", "machines", "squat",
    "Back flat on the pad and feet mid-platform; descend as deep as comfortable and drive up through the whole foot. Use the safety stops.",
    "Leđa su ravno na jastuku, stopala na sredini platforme; spustite se koliko je ugodno i odgurnite se cijelim stopalom. Koristite sigurnosne graničnike."],
  ["bb-squat", "Barbell back squat", "Čučanj sa šipkom na leđima", "barbell", "squat",
    "Squat inside a rack with safety pins set; brace, sit down between your hips and stand up with the bar over mid-foot.",
    "Čučnite u stalku s postavljenim graničnicima; zategnite trup, spustite se između kukova i ustanite sa šipkom iznad sredine stopala."],
  ["smith-squat", "Smith machine squat", "Čučanj na Smith mašini", "machines", "squat",
    "Place your feet slightly in front of the bar; sit down under control and use the hooks to rack safely.",
    "Stopala postavite malo ispred šipke; spuštajte se kontrolisano i koristite kuke za sigurno odlaganje."],
  ["bulgarian", "Bulgarian split squat", "Bugarski čučanj", "dumbbells", "squat",
    "Rear foot on a bench, front foot far enough forward to stay balanced; lower the back knee and drive through the front foot.",
    "Zadnje stopalo je na klupi, prednje dovoljno naprijed za ravnotežu; spustite zadnje koljeno i odgurnite se prednjim stopalom."],
  ["walking-lunge", "Walking lunge", "Iskorak u hodu", "bodyweight", "squat",
    "Take a long step, lower the back knee toward the floor and drive through the front foot into the next step.",
    "Napravite dug korak, spustite zadnje koljeno prema podu i odgurnite se prednjim stopalom u sljedeći korak."],
  ["hip-abduction", "Machine hip abduction", "Odmicanje kukova na spravi", "machines", "hinge",
    "Sit tall with the pads outside your knees; press the knees apart and return slowly.",
    "Sjedite uspravno s jastucima s vanjske strane koljena; razmaknite koljena i polako se vratite."],
  ["back-extension", "45° back extension", "Ekstenzija leđa na 45°", "machines", "hinge",
    "Pad just below the hip crease; hinge down with a neutral spine and squeeze your glutes to rise to a straight line, not beyond.",
    "Jastuk je odmah ispod pregiba kukova; spustite se neutralnih leđa i stiskom gluteusa podignite do ravne linije, ne dalje."],
  ["hip-thrust", "Barbell hip thrust", "Hip thrust sa šipkom", "barbell", "hinge",
    "Upper back on a bench and a padded bar over your hips; drive up until your hips are level, chin tucked and ribs down.",
    "Gornja leđa su na klupi, šipka s jastukom preko kukova; podižite dok kukovi nisu u ravni, brada uvučena, rebra dolje."],
];
export const exercises: Exercise[] = [
  ...catalogue.map((row) => [row, true] as const),
  ...libraryCatalogue.map((row) => [row, false] as const),
].map(
  ([[id, name, nameBs, equipment, pattern, cue, cueBs, timed], auto]) => ({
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
    video: videoGuides[id]?.url,
    videoTitle: videoGuides[id]?.title,
    videoCreator: videoGuides[id]?.creator,
    auto,
    tier: tiers[id] && {
      rank: tiers[id][0],
      title: tierLists[tiers[id][1]][1],
      url: `https://www.youtube.com/watch?v=${tierLists[tiers[id][1]][0]}${tiers[id][2] ? `&t=${tiers[id][2]}s` : ""}`,
    },
  }),
);
export function allExercises(preferences?: Pick<Preferences, "customExercises"> | null): Exercise[] {
  const custom = preferences?.customExercises;
  if (!custom?.length) return exercises;
  return [...exercises, ...custom.map((entry): Exercise => ({
    ...entry,
    nameBs: entry.nameBs || entry.name,
    cue: "Your custom exercise. Use a setup and technique you know.",
    cueBs: "Vaša vlastita vježba. Koristite poznatu postavku i tehniku.",
    auto: false,
    convention: entry.timed
      ? "Seconds; 0 reps and kg / Sekunde; 0 ponavljanja i kg"
      : entry.equipment === "dumbbells"
        ? "kg per dumbbell; reps per side / kg po bučici; ponavljanja po strani"
        : entry.equipment === "barbell"
          ? "Total kg including bar / Ukupno kg sa šipkom"
          : entry.equipment === "machines"
            ? "Displayed machine kg / kg prikazani na spravi"
            : "kg = 0; reps per side / kg = 0; ponavljanja po strani",
  }))];
}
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
  preferences?: Pick<Preferences, "customExercises"> | null,
) {
  const equipment =
    (location === "home" ? profile.homeEquipment : profile.gymEquipment) ??
    profile.equipment;
  return allExercises(preferences).filter(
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
  const tierOrder = ["S+", "S", "A+", "A", "B", "C"];
  const tierScore = (exercise: Exercise) => {
    const index = tierOrder.indexOf(exercise.tier?.rank ?? "");
    return index < 0 ? tierOrder.length : index;
  };
  const pick = (pattern: Pattern, offset = 0) => {
    const ranked = profile.planStyle === "ranked";
    const choices = available
      .filter((e) => (ranked || e.auto) && e.pattern === pattern)
      .sort((a, b) =>
        (ranked ? tierScore(a) - tierScore(b) : 0) ||
        Number(a.equipment === "bodyweight") - Number(b.equipment === "bodyweight"),
      );
    const preferred = ranked && choices.length
      ? choices.filter((exercise) => tierScore(exercise) === tierScore(choices[0]))
      : choices;
    return preferred.length ? preferred[offset % preferred.length] : undefined;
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
