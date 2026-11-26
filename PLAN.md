# Personal fitness app — implementation plan

Status: planning only. No application code, accounts, paid services or deployments authorized by this plan.

## 1. Product and boundaries

A private, phone-installable app for one person initially, usable on iPhone, Android and a computer. Interface and original instructional content in Bosnian and English. Progress syncs between devices. Training goals and food preferences are collected inside the app, not before development.

Complete first release: onboarding; gym and home programs; exercise instructions and public video links; workout logging and progression; calorie and macro targets; food and homemade-recipe logging; affordable Bosnian meal suggestions; weight and strength history; offline logging; synchronization; backup and deletion.

Not included: public/social feeds, subscriptions, trainer marketplace, smartwatch integrations, photo-based calorie guesses, injury diagnosis, or pirated training content. App-store binaries are not needed for the first release.

## 2. Platform decision

Use a responsive progressive web app (PWA). One deployment serves phones and desktop; installation uses the browser's supported home-screen flow. No Mac or app-store account is required for this route. The app must also remain fully usable without installation.

Proposed stack, subject to checking an existing repository before implementation:
- React + TypeScript + Vite for the interface.
- React Router for navigation; an established accessible component library for dialogs and forms.
- Supabase Auth and PostgreSQL for private sign-in, storage and access policies.
- IndexedDB, via a small established helper, for cached data, local drafts and pending writes.
- A service worker for the app shell and update handling, not a blanket cache of private network responses.
- A static HTTPS host. Select the actual provider and region after checking current limits, privacy terms and costs.

No custom backend framework or AI dependency. Server functions are used only where privileged operations are necessary, such as deleting the authenticated user's account.

Internet is required for first sign-in, new online food searches, video playback and cross-device synchronization. Previously cached exercises, plans, foods and logs remain usable offline. Do not promise background synchronization or timer alarms while iOS suspends the app.

## 3. Onboarding inside the app

Use short, resumable steps, with optional fields clearly marked:
1. Language, private email sign-in and explanation of cloud storage.
2. Age, height, current weight, activity level and the physiological input required by the chosen energy equation. Explain its purpose; allow manual targets when an estimate is unsuitable or the user declines that input.
3. Primary goal: build muscle, lose fat, maintain, or improve strength; optional secondary preference and target weight.
4. Training experience, days per week, session duration, available equipment and preferred location. Save separate home and gym equipment profiles.
5. Exercise limitations and movements to avoid. Avoid collecting detailed medical histories; restrictions are not a medical assessment.
6. Food preferences, allergies, disliked foods, weekly budget in BAM, cooking time, usual Bosnian meals and typical meal frequency.
7. Preview the proposed program, estimated nutrition targets and why they were selected. Let the user edit before accepting.

Ask adult status before generating weight-management targets. For under-18 users, pregnancy/breastfeeding, or other situations outside the formula's intended population, retain logging but do not generate automated calorie-restriction advice. Explain the limit and recommend qualified guidance.

All answers remain editable. Changing goals creates a new plan/target version; it never rewrites completed workouts or previous food totals.

## 4. Navigation and screens

Five bottom tabs on phones; a sidebar on desktop:

| Tab | Screens and purpose |
| --- | --- |
| Today | Today's workout, food totals, quick food entry, weigh-in and visible sync status |
| Train | Weekly plan, program details, exercise library, exercise details, active workout and completed session |
| Food | Daily diary, food search, barcode/manual entry, recipe editor, saved meals and suggested meals |
| Progress | Workout calendar, exercise history, strength records, weight trend and optional waist measurements |
| Settings | Profile, goals, equipment, dietary preferences, language, privacy, backup and account management |

Supporting screens: sign-in/recovery, onboarding, sync-conflict review and installation help.

### Core journeys
- Sign in, complete onboarding, review targets, start the first workout.
- Open a workout, inspect technique, record sets, rest, finish, then see the session on another device.
- Switch from gym to home and obtain compatible alternatives without changing completed records.
- Search a food or create a recipe, choose grams/servings, log it and see daily totals update.
- Record weight, review the trend and choose whether to accept a target adjustment.
- Log offline, close/reopen, reconnect and confirm each entry appears exactly once.
- Export data or explicitly delete the account and local cache.

## 5. Workout behavior

### Exercise catalogue
Each exercise has a stable ID, Bosnian/English names and instructions, movement pattern, muscle groups, equipment requirements, load convention, technique cues, substitutions and an attributed public video URL. Include warm-ups and explain effort/RIR in plain language.

Use public, authorized Jeff Nippard/Novak Sudar videos where suitable, with original bilingual summaries. Do not promise the videos themselves are bilingual. Keep instructions usable if a video disappears or cannot be embedded. No video downloading or offline rehosting.

Start with approximately 50–70 carefully reviewed exercises covering machines, free weights, bands and bodyweight. Completeness means every exercise used in a shipped routine has instructions and an appropriate technique reference—not a huge partially populated catalogue.

### Program selection
Use a small, transparent library of original programs, not random daily generation. Cover 2–4 training days, experience levels and available equipment. Higher-frequency preferences can distribute the same appropriate work across additional days; do not equate more days with unlimited additional volume. If equipment or session length makes a preference impossible, explain and offer the closest feasible schedule.

Each program defines exercise order, working sets, rep ranges, rest guidance, effort targets and progression. Height/weight alone do not choose a program. Never prescribe a beginner's starting load solely from body weight.

### Session logging
- Previous performance beside the current set; deliberate confirmation rather than automatically marking it completed.
- Log reps, load and optional RIR; distinguish warm-up and working sets.
- Bodyweight, assisted, timed and unilateral exercises use suitable units and explicit load conventions.
- Rest timer uses a stored deadline so returning from a locked screen shows the correct remaining time. Sound/notifications are best-effort platform behavior, not guaranteed background alarms.
- Autosave drafts; resume after reload or interruption. Support notes, substitutions, skipped exercises, corrections and undoing an accidental completion.
- Double progression where appropriate: suggest the smallest available load increase after completed sets meet the prescribed upper rep range and effort criteria. Otherwise repeat or adjust reps. The user confirms changes.
- Show records and comparable exercise histories. Label estimated strength metrics as estimates and omit them where the calculation is inappropriate.

## 6. Nutrition and ordinary Bosnian food

### Targets
Use a documented adult energy-estimation equation with an explained activity assumption, then a conservative goal adjustment. Treat calories as a starting estimate, not measured expenditure. Protein is weight-based within a reviewed range appropriate to the goal; fats and carbs share the remaining energy. Document units, calculation version, rounding and safety boundaries before implementation.

Provide manual target overrides. Do not automatically eat back exercise calories. Support optional weight-trend-based target reviews only after sufficient complete intake and weigh-in data; incomplete days are not zero-calorie days. Show the reason and require acceptance before changing targets. Do not copy a proprietary coaching algorithm.

### Food sources
- A reviewed starter set of common ingredients and Bosnian meals: eggs, chicken, potatoes, rice, oats, bread, dairy, beans, seasonal produce, ćevapi, somun, pita varieties, grah, sarma and similar everyday foods.
- Structured external packaged-food lookup, initially evaluating Open Food Facts. Check licensing, attribution, coverage and request limits before integration.
- Manual custom foods and recipes are first-class features, not a last resort.

Each food records its source, per-100-g basis, nutrients available, preparation state and whether it is generic, label-based or an estimate. Missing nutrients stay unknown rather than appearing as zero. Keep raw and cooked entries distinct; do not invent cup-to-gram conversions.

### Diary and recipes
Track calories, protein, carbohydrates, fat and fibre. Allow grams, supported portions, saved meals, favourites, recent foods and copying a previous meal/day with confirmation.

Recipes store ingredient quantities and either total finished cooked weight or a defined serving count. Recipe nutrients derive from ingredients; logged servings retain a snapshot so editing a recipe does not silently change history. User-entered values and external entries receive unit and plausibility checks.

### Affordable suggestions
Use a small curated meal library with ordinary ingredients, adjustable portions and ingredient swaps. Respect recorded allergies/preferences; unknown allergen information must be marked, not declared safe. Nutrition targets apply across the day, not to a supposedly perfect single food.

Use user-editable ingredient prices or clearly dated approximate prices in BAM. A weekly food budget informs suggestions but cannot guarantee current supermarket prices. Generate a simple shopping list from chosen meals. No supplements required, no expensive ingredient bias, and no moral labels for food.

## 7. Progress and language

Track weight, optional waist measurements, workout frequency, exercise performance and nutrition totals. Weight charts show actual entries and a clearly labelled smoothed trend, with gaps rather than invented data. Missing logs are not failures or zero intake.

Use kg, cm, grams, kcal and BAM by default. Localize dates, decimal entry, plurals and text; preserve Bosnian characters. Search supports aliases such as cevapi/ćevapi. User notes remain as entered. Changing language never changes IDs, values or history.

## 8. Data model and invariants

Core records:
- Profile/preferences, equipment profiles and versioned targets.
- Exercises with translations, video/source metadata and original program templates.
- User plans, scheduled sessions, workout sessions and set entries.
- Foods, custom recipes/ingredients, food diary entries and selected meal plans.
- Body measurements.

User-owned server records carry user ID, stable client-generated ID, revision, timestamps and deletion state where synchronization requires it. All nutrients and loads use documented canonical units.

Diary entries snapshot nutritional values and recipe portions. Workout records snapshot exercise names/load conventions and relevant prescription. Editing a template, food or program cannot mutate historical results. Plan changes are versioned.

Store event timestamps with timezone information and explicit local diary dates so travel/timezone changes do not move old meals between days. Auth tokens are not stored in exported files.

## 9. Offline synchronization and data loss prevention

- Write each log change and pending operation to IndexedDB in one local transaction before showing it as saved locally.
- Push idempotent operations using stable operation IDs; retries cannot duplicate sets or meals.
- Apply server-authoritative revisions; refresh on launch, reconnect and foreground return. Background operation is an enhancement, not a dependency.
- Distinct entries merge. Concurrent changes to the same record require a visible conflict decision; never silently discard a workout or meal.
- Deletion markers prevent an offline device from resurrecting a deleted record.
- Show Saved on this device / Syncing / Synced / Needs attention.
- Pending changes survive restarts. Explain and resolve pending data before sign-out or account switching; never expose one account's cache to another.
- App updates must not force-reload an active workout or erase pending operations. Database migrations preserve existing logs.
- Export a versioned JSON backup and readable CSV logs. Provide validated restore with a preview, stable-ID deduplication and conflict handling, not blind overwrite.

## 10. Privacy and security

Treat weight, restrictions and dietary information as sensitive. Minimize collection; no advertising trackers or public profiles. Explain the cloud provider and third-party video/food requests. Prefer click-to-load video embeds.

Use verified email authentication with supported recovery. Rate-limit privileged endpoints. Every user-owned table has tested row-level access policies; all server validation and ownership checks remain necessary even with client validation. No service-role keys in the frontend. Secrets stay in deployment settings.

Export is explicit. Account deletion requires recent authentication and confirmation, deletes owned cloud data and clears reachable local caches. Explain provider backup retention and that offline devices may retain cached data until reconnect/sign-out. Never claim immediate physical erasure from all backups.

Select a suitable hosting region and document backup/restore procedures, retention and remaining limitations before launch. Future multi-user support relies on per-user isolation from day one, not shared single-user tables.

## 11. Visual direction and accessibility

A practical training notebook, not a social feed: cool slate surfaces, restrained cobalt for actions and amber for rest states. Barlow Condensed for short exercise/session headings; Source Sans 3 for text and tabular data. Use both only after confirming Bosnian glyph support and license suitability.

Signature interaction: a compact set ledger with Previous / Today values, large completion controls and an inline rest countdown. Nutrition uses readable totals and a clear remaining budget, not decoration or guilt-inducing messages.

Mobile: five thumb-reachable tabs, at least 44px touch targets, safe-area padding, decimal keyboards, minimum 16px form text, visible focus, accessible labels, no zoom disabling and reduced-motion support. Light and dark themes follow system preference with an override. Desktop gains space, not different behavior.

Validate long translations, large text, keyboard-open screens, missing videos, empty histories, slow connections and failed sync. Prefer explicit buttons to hidden gestures.

## 12. Implementation order and exit conditions

| Phase | Deliverable | Exit condition |
| --- | --- | --- |
| 1. Foundations | Repository setup, navigation, bilingual shell, auth, schema/access rules, onboarding | Sign in, resume onboarding and see the same saved profile on a second session |
| 2. Training | Reviewed exercises/programs, equipment selection, session logger and history | Complete and resume a workout; correct a set; verify suggestions and history |
| 3. Nutrition | Targets, food sources, diary, recipes and affordable meal suggestions | Log ordinary Bosnian meals, calculate a cooked recipe and preserve historical values |
| 4. Progress and sync | Trends, full offline queue, conflicts, backups and restore | Two-device/offline scenarios show no duplicates, silent overwrites or resurrected deletions |
| 5. Phone release | Installable PWA, accessibility, safe updates, privacy/deletion and deployment guide | Real iPhone and Android journeys pass; export/restore and isolation verified |

Offline-friendly IDs and persistence boundaries must be designed in phase 1 and exercised as each logging feature is built; phase 4 hardens the whole flow rather than retrofitting it.

## 13. Verification plan

Focused calculation tests: nutrition units and rounding; raw/cooked distinctions; recipe yields; snapshots; goal changes; missing values; progression eligibility; load conventions; trend minimum-data rules; decimal-comma input and day boundaries.

Database/security tests: two test users cannot read/write each other's records; malicious owner IDs are rejected; privileged deletion uses the authenticated identity.

Synchronization scenarios: offline restart, flaky connection, duplicate retries, concurrent edits, delete-versus-edit, account switching, session expiry and database migration with pending entries.

Browser journeys: onboarding to completed workout; food/recipe entry; cross-session sync; profile/language changes; export/restore; deletion. Use deterministic isolated fixtures, not live food APIs in automated tests.

Real hardware: iPhone Safari and installed PWA; Android Chrome and installed PWA. Check keyboard, timers after lock, safe areas, text enlargement, offline relaunch and interrupted installation/auth flows. Desktop emulation alone is not acceptance.

## 14. Launch prerequisites, costs and remaining decisions

Decided: PWA first; bilingual; one private user initially; cloud sync; original routines and authorized public content; onboarding collects personal requirements.

Needed at implementation/deployment time: project name/repository location, hosting and Supabase account access through secure setup, current provider-plan review, email delivery configuration, real iPhone/Android test access and approval before publishing or accepting provider terms. Do not ask for passwords or API secrets in chat.

Do not promise zero ongoing cost: hosting, database, auth email and optional custom domain depend on current plans and usage. No paid AI service or paid food API is required by the design. Exact costs and EU-region availability remain unverified.

Before building the recommendation engine, verify the chosen nutrition/training guidance against reputable sources and document exact ranges and exclusion rules. Before populating the catalogue, check video availability and food-data licensing. No medical claims or guaranteed results.

Planning limitations: no code/repository inspection, no provider setup, no fresh clinical-source review, no Bosnian food-coverage test and no phone testing performed. Earlier competitor research used official product pages, not hands-on app trials.
