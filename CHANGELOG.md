# Changelog

## Unreleased

- Added conservative, editable warm-up suggestions that stay separate from working-set progress.
- Added meal-prep scaling and measured cooked-yield correction without rewriting diary history or changing grocery totals for water loss.
- Added device-only private progress photos with local-storage consent, dated views, notes, comparison, downloads and owner-scoped deletion.
- Added local nutrition-label photo OCR, editable detections, explicit gram-basis conversion and mandatory final review; images are never uploaded or retained.
- Refined light/dark design with a slate navigation rail, compact section controls, clearer workout-set progress and mobile-safe touch targets.
- Moved food entry and recognition tools above the library; added in-page shortcuts and expandable daily meals without hiding nutrition/safety warnings.
- Prioritized weigh-ins on Progress and made private photo entry optional to expand; no journal or nutrition data migration.
- Replaced the slate/blue palette with a comic-book visual system: inked frames, halftone paper, yellow action panels, red accents, original dumbbell burst artwork and matching install icons in light/dark modes.
- Extended comic styling across page chapters, exercise/food cards, calendar days, tables, file inputs, settings, onboarding and technique dialogs; removed remaining blue hover states.
- Added eight consistency ranks with badges, daily XP, a visible unlock ladder, progress meters, mobile/sidebar rank indicators and rank-up feedback after saved workout completion.
- Derive XP from eligible saved training dates, capped at 100/day, without rest-day penalties or body-weight/food/photo rewards.
- Replaced video-first exercise guides with original animated comic demonstrations for all 42 exercises: an inked figure, equipment, phase captions and action lines, drawn offline from authored key poses. Pause/play is available, and reduced-motion users start paused. Verified public videos remain as an optional secondary link.
- Added Bangers comic lettering for page titles, halftone corners on chapter headers, yellow narration-caption notices and a yellow ink shadow in dark mode so panels stay legible.
- Restyled demos and chapter headers in a Spider-Verse-inspired print look: animation on twos (12 drawings/second), cyan/magenta misregistration, Ben-Day shading, radial action rays and sound-effect bursts on the hardest part of each rep.
- Added 18 top-ranked library exercises from Jeff Nippard's "Best and Worst … Exercises" ranking videos (e.g. hack squat, seated cable fly, Bayesian curl, overhead cable triceps extension, walking lunge, hip abduction), each with its own animation and bilingual cues. Exact-match exercises show their tier with a timestamped link. Library extras are substitutes only, so existing generated programs are unchanged.
- Added a Standard / Top-ranked plan style: Top-ranked fills each movement slot with the best-tiered available exercise (library extras included); Standard plans are unchanged.
- Rest timer now starts automatically after a completed working set using the planned rest, shows a comic countdown bar and vibrates once when rest ends (where the device supports it).
- Added "NEW PR!" bursts for heavier loads, more reps at the best load or longer holds versus finished sessions; a plate calculator for barbell exercises; a comic session recap with PNG share/download; and a full-screen rank-up cover.
- Exercise demos gained a common-mistake panel, half-speed tempo, and working-muscle highlights with a legend.
- Progress shows weekly hard sets per muscle against a 10–20 set guideline; Today shows weekly challenge stamps (planned training days, food-log days, check-in) that never award XP or reward eating less or training more.
- Food diary shows protein per meal with a gentle hint under 25 g for main meals; added five Bosnian home recipes (bosanski lonac, ćevapi sa somunom, krompiruša, musaka, sataraš) with ingredient-derived estimates.
- Fluid interactions in comic ink (Apple "Designing Fluid Interfaces"): every dialog — exercise guides, the session recap and the rank-up cover — is a spring-driven sheet you can drag down with 1:1 tracking, rubber-banding, flick projection and mid-flight grabbing, with shared focus trapping and focus return; the cover turns to the recap like a comic page. Tab highlights travel between options; presses respond on pointer-down; demos scrub under the finger; top and bottom bars are translucent dotted paper; set completion and PRs get matching haptics. Reduced motion, reduced transparency and increased contrast are respected.
- Food diary now opens with "Suggested for {meal}": three diet- and allergy-safe recipe ideas sized to the remaining day (capped at one normal meal share), with one-tap logging, recipe method, ingredients and source link; a filterable Recipe ideas browser; and a Today strip with the next meal idea. Weekly plans choose breakfasts/mains by recipe type, so Bosnian and new recipes now appear.
- Added 15 researched recipes (Coolinarika classics such as pileći paprikaš, ćufte and prebranac; BBC Good Food–inspired high-protein staples), written in our own words with attribution; nutrition derived from built-in ingredients.
- Clearer screens: Today leads with one "Today's workout" card and compact nutrition/week/weight tiles (one shared weekly counter); Train → Plan shows workouts first with settings and rules folded away and plain prescriptions ("stop 2 reps short" instead of RIR); Progress is split into Body / Strength / Week tabs; one primary button per screen.
- Build your own training: empty workouts with an exercise picker, saved routines (create, edit, start, save a session as a routine) and custom exercises with their own muscles; supersets/circuits with round-aware rest; Normal/Drop/Failure set types; optional keep-screen-awake during workouts.
- Exercise guides show history: best weight, estimated 1RM (Epley), best volume, rep records, a dependency-free trend chart and past sessions.
- Progress adds a front/back muscle heatmap, week streaks (planned days, with a gentle one-day option) and monthly/yearly recaps.
- Adaptive calories: estimated expenditure from complete diary days and the weight trend, with confidence, safe clamps (≥1,200 kcal, ≤~1%/week loss, ±150 kcal/week) and explicit Apply/Keep.
- Recipe import from a link: a Vercel function reads schema.org Recipe data (https only, private-address and DNS checks, 5 s / 2 MB limits); ingredients are matched to the food catalogue with an editable preview.
- Friends (opt-in, account required): handles, friend requests, feed of explicitly shared workout summaries, likes, a consistency leaderboard, block and report. Requires `supabase/social.sql`.
- Clear passwordless "Create account or log in" choice on the first screen and an Account card in Settings.

## 0.2.0 — 2026-11-26

- Added direct public technique guides for all 42 exercises with source provenance.
- Added persistent weekly meal plans, batch leftovers, grocery aggregation, favourites and camera barcode decoding.
- Added concrete progression proposals, configurable increments, repeat-workout resets and a movable linked workout calendar.
- Added complete-day food confirmation, conservative weekly check-ins and combined weight/waist/strength progress.
- Added controllable reminders, calendar export and optional private Web Push backend.
- Hardened sync race handling, durable replay, account isolation, timeout handling and upgradeable owner-bound SQL.
- Documented real-phone acceptance and remaining cloud/HTTPS/push deployment requirements.

## 0.1.0 — 2026-11-26

- Created Snaga, a bilingual installable personal fitness journal.
- Added in-app onboarding, gym/home plans, exercise guides and durable workout logs.
- Added Bosnian/everyday foods, macros, custom recipes and weight progress.
- Added optional Supabase sync with revision conflicts, private access policies and account deletion.
- Added validated backups, first-run recovery, local storage status and offline app assets.
- No production deployment or paid training content included.
- Blocked onboarding and writes after a browser-storage open/read failure; retries require reopening the existing journal.
- Added multiple simultaneous goals, combined training/nutrition rules and migration of existing single-goal profiles and backups.
