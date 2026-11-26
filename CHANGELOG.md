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
