# Snaga

A bilingual (English/Bosnian) personal workout and nutrition journal for desktop, iPhone and Android. A responsive installable web app, not an App Store binary.

## Run locally

Requires Node 22+ and npm.

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite prints a LAN URL for phone layout testing on the same Wi-Fi; Windows Firewall may require your permission. LAN HTTP is **not** a substitute for HTTPS deployment, phone installation or offline verification. Never expose the development server directly to the internet.

```sh
npm test
npm run build
npm run preview -- --port 4173
```

Deploy the generated `dist/` directory to a static **HTTPS** host at the domain root. Hash-based navigation needs no special SPA rewrite. No hosting account has been created or deployment performed.

## Included

- Four-step onboarding: goals, profile, experience, schedule, separate home/gym equipment, food preferences, allergies and weekly BAM budget. Valid setup drafts survive reload in the same tab. All profile settings are editable.
- Equipment-aware original 2–6-day programs; strength-oriented rep ranges and shorter rotating mini-sessions for short time budgets. Written restrictions require your own qualified review, not automated injury interpretation.
- 42 bilingual exercise guides, public technique references, substitutions, saved set logs, warm-ups, optional RIR, rest deadlines, session resumption/history and conservative progression suggestions.
- Warm-up guidance offers explicit lighter preparation sets using the same load convention as working sets. Reps/loads stay editable, and warm-ups never count toward working-set progression.
- Everyday ingredients and Bosnian dishes; food diary, corrections, cooked-yield recipes, saved favourites, explicit barcode entry and permission-controlled camera decoding through ZXing. Images stay on the device; only the decoded barcode is sent for an Open Food Facts lookup.
- Nutrition-label photo entry runs opt-in Tesseract OCR locally in memory (JPEG/PNG/WebP up to 20 MB / 24 megapixels). The first run downloads the engine and English/Bosnian data from jsDelivr; no image is uploaded. Detected text is editable, uncertain nutrients remain blank, serving/ml labels require a verified gram conversion, and the final food editor requires explicit review. OCR is not reliable enough to skip checking the package. A cancelled engine initialization may require page reload before retry; manual entry remains available.
- Persistent seven-day meal plans with editable portions, original recipe instructions, batch leftovers, grocery aggregation and editable illustrative BAM prices. Daily cooking-time, calorie/protein shortfalls and budget overages are disclosed, not hidden. Verify allergens and package labels yourself.
- Meal-prep batches can be scaled before cooking or corrected to the measured cooked weight afterward. Measurement preserves ingredient totals and groceries, adjusts nutrition density and allocated portions proportionally, and never rewrites saved diary snapshots. If a multi-entry batch save fails, keep the page open and retry its retained snapshot.
- Weight/waist entries, weight trends, comparable strength changes and a combined progress view. Weekly check-ins require confirmed complete food days and enough distinct weigh-ins before offering an explicitly accepted target change.
- Private progress photos support dated front/side/back views, notes, side-by-side comparison and individual JPEG downloads. They are resized to 1,600 px and re-encoded to remove original metadata. No analysis or image upload.
- Flexible workout calendar, missed-session rescheduling, location changes, saved-workout repeat and concrete next-session proposals that are never marked completed automatically.
- Configurable in-app and exported phone-calendar reminders, plus optional private Web Push delivery code. See `REMINDERS.md`; no background delivery is active until its server is configured.
- IndexedDB persistence, validated JSON backup/export and non-overwriting restore, including recovery from the first-run screen.
- Optional authenticated cloud synchronization, conflict decisions, tombstones, idempotent operations, account isolation and confirmed account deletion.
- Installable production PWA, cached app shell/fonts and safe update prompt. Light/dark appearance follows your operating system.
- Comic-book UI: warm halftone paper, black ink borders/offset shadows, yellow action panels, red/violet/green nutrition accents and an original burst-and-dumbbell illustration. Condensed uppercase headings stay separate from plain, readable form labels and numbers. Dark mode keeps the same visual language. Compact section controls, route-safe shortcuts and on-demand private photo entry remain intact.
- Comic coverage includes chapter-style page headers with halftone corners, Bangers title lettering, yellow narration-caption notices, inked food/exercise cards, calendars, workout tables, forms, settings, onboarding, camera/file controls and technique dialogs in light/dark modes. Dark mode uses a yellow offset shadow so inked panels stay visible. Native inputs and safety/privacy text remain readable; no tracking service.
- Training ranks appear on Today, Progress, the desktop sidebar and the mobile header. Earn 100 XP per distinct completed training date, with at least one completed non-warm-up working set (reps or seconds) in a non-skipped exercise. Drafts, proposed values, warm-up-only and future-dated logs do not count. Ranks reward self-reported consistency, not strength or body composition; rest days never remove XP. Multiple workouts on one date cannot multiply XP.
- The Rookie → Iron → Bronze → Silver → Gold → Platinum → Diamond → Legend ladder and thresholds live in `src/ranks.ts`. The meter shows XP within the current rank; the badge shows lifetime eligible XP. Ranks are derived from the active journal, not stored separately: completed history counts immediately, backups/sync retain it, and deleting/reopening/correcting logs can recalculate it downward. A successful workout completion announces a newly unlocked rank.
- Verification: 107 Vitest tests passed, including all rank boundaries, same-day deduplication, timed/bodyweight eligibility, rest-day retention and maximum-rank handling. Browser QA restored an isolated two-day journal (200 XP), added a third saved day (Iron / 300 XP), reloaded, reopened and finished a workout, and observed the real rank-up toast without duplicate XP. QA records were removed afterward. All five main screens fit at 320 px in both themes/Bosnian; 390 px/mobile and desktop views, guide dialog focus and rank ladders were inspected. Physical phones and live Supabase remain unverified.

## Enable private cross-device sync

Local-only mode works without any environment configuration. The header and Settings explicitly say so. A local save is never labelled as cloud-synced.

1. Create a Supabase project in a region you accept. Review current terms, costs, backup retention and privacy requirements yourself.
2. In its SQL editor, run `supabase/schema.sql` as `postgres`.
   The updated SQL adds new journal kinds and owner-bound write/delete RPC signatures. Upgrade SQL and frontend together; do not leave an old installed app writing against changed RPCs. Follow `PHONE_TESTING.md` for real-device acceptance.
   For Friends, also run `supabase/social.sql` (after `schema.sql`). It is private by default: only accepted friends see a profile or shared posts, handles are found by exact lookup only, and `report_content` rows are for an administrator to review.
3. Enable email authentication and configure reliable email delivery. In Auth URL settings, set the deployed Site URL and allow the exact local/deployed redirect URLs you intend to use. In **Authentication → Emails → Magic Link**, add `{{ .Token }}` to the template so the email also contains a one-time code: apps installed on an iPhone home screen cannot receive the link (it opens in Safari), so they sign in by typing the code.
4. Copy `.env.example` to `.env`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your project URL and **public anon/publishable key**. These values are public frontend configuration. Never use a service-role key. On Vercel, add the same two variables under **Project → Settings → Environment Variables**.
5. Restart the dev server or rebuild and redeploy after changing build-time variables (on Vercel: **Deployments → ⋯ → Redeploy**).
6. Open Settings and request a sign-in link, then tap the link or type the emailed code. New devices can also sign in before onboarding. A newly signed-in account gets its own isolated cache; local guest logs are **not uploaded automatically**. Choose “Import this browser’s local journal” explicitly to copy them into the account.
7. Sign in on the second device. Verify the same entries appear. Conflicting edits to the same entry require an explicit choice; distinct entry IDs merge.

The database permits authenticated reads of only the current user's records. Direct client table writes are revoked: writes use an owner-bound revision-checking RPC. Record tombstones must remain to prevent resurrection from stale offline devices. Keep the operation ledger for idempotent retry handling; retention/compaction needs a deliberate migration, not manual deletion.

Cloud records are a generic private journal, not a public content API. SQL enforces ownership, payload envelope/size and revisions; TypeScript/Zod validates domain data at client import/read/write boundaries. Do not reuse it as a public untrusted multi-user API without a separate review and full server-side domain validation.

## Offline behavior and backups

After a production HTTPS/localhost visit has installed the service worker, cached screens, exercises and previously saved data can reopen offline. Online searches, videos, sign-in and cross-device sync need internet. Browser/OS storage can still be cleared or evicted: regularly **export a JSON backup** and store it privately.

- Log writes complete a local IndexedDB transaction before reporting local success.
- Pending cloud operations survive refresh and retry with stable IDs.
- Conflicts never silently choose a winning workout/meal.
- Nutrition and recipe data in diary entries are snapshots, not live references to mutable catalogue values.
- Restore validates the whole backup before adding records, ignores identical duplicate IDs and rejects conflicting IDs/tombstones rather than overwriting.
- Progress photos use a separate, account-scoped **device-only** IndexedDB store. They are not encrypted, synced or included in JSON journal backups. Export individual photos from Progress and re-add them on another device; browser/OS eviction can otherwise lose them. Anyone with access to the browser profile may access the stored images.
- Device-journal deletion clears that owner's local journal and progress photos, **not cloud records**. Later sync may download journal records again, but cannot restore photos.
- Cloud-account deletion removes the authenticated account, its owned records and its private photos on the current device. Provider backups have separate retention; photos on other devices remain local and cannot be remotely erased. Offline devices may retain old caches until reconnect/sign-out; the app does not promise remote erasure from an offline device.
- Sign-out isolates journals but does not erase another account's IndexedDB cache. Browser/device security remains important on shared devices. Keep pending changes backed up before signing out.

No background timer alerts or background sync are guaranteed while a phone suspends the PWA. Timers use saved deadlines and catch up when the app resumes.

## Content and calculation notes

Training templates, cues and local food descriptions are original. No paid Jeff Nippard or Novak Sudar courses/programs are included or downloaded. Official public references include:

- https://www.youtube.com/@JeffNippard
- https://www.youtube.com/@NovakSudarOfficial
- https://www.youtube.com/watch?v=VL5Ab0T07e4 (conventional deadlift)
- https://www.youtube.com/watch?v=_oyxCn2iSjU (barbell Romanian deadlift)

Every exercise guide opens with an original animated comic demonstration (`src/move-demos.ts`, rendered by `src/MoveDemo.tsx`): authored key poses, two-bone kinematics and no network access. The animations show movement shape, not personal technique coaching. Optional real-person video links and their exact movement/equipment provenance are recorded in `VIDEO_SOURCES.md`. Metadata verification does not mean medical validation, and external video availability can change.

Tier badges come from Jeff Nippard's YouTube ranking videos (chest, back, shoulders, biceps, triceps, quads, glutes; titles checked via YouTube oEmbed on 2026-11-27, ranks taken from community transcriptions of those videos and linked to the video timestamps). Only exact movement matches carry a badge. The 18 exercises added from those lists (`auto: false` in `src/exercises.ts`) appear in the library and as session substitutes but are never auto-selected, so existing generated programs stay identical. Novak Šudar's exercise library is inside his paid program and is not used.

Built-in foods and prices are **illustrative generic estimates**, not a verified nutrition database or current Bosnian prices. Homemade dishes vary. Custom foods and recipes let you use your own labels and quantities. Open Food Facts lookups are user-triggered community data; review their [data licensing](https://world.openfoodfacts.org/data) before redistributing a derived public database. Unknown fibre remains unknown rather than zero.

Adult energy targets use the [Mifflin–St Jeor equation](https://pubmed.ncbi.nlm.nih.gov/2305711/), assumed activity multipliers and modest goal adjustments. Protein starts at 1.6 g/kg (1.8 during fat loss), fat at 28% of energy, with the remainder allocated to carbohydrate. These are configurable generic starting estimates, not individualized clinical advice. No generated targets for under-18s or flagged special situations; manual inputs cannot override those exclusions. No automatic target below the conservative 1,500-kcal guard is generated. This is not a universal safety threshold or a treatment recommendation.

Goals are multi-select in onboarding and profile settings. Strength affects compound rep ranges; fat loss keeps effort conservative. For calories, weight maintenance takes precedence (no adjustment); otherwise fat loss uses −300 kcal, or −150 when combined with muscle building. Without fat loss/maintenance, muscle uses +150 and strength alone +100. Manual targets still take precedence. Existing single-goal profiles/backups migrate to a one-item `goals` array; completed workouts and food entries are unchanged.

Weekly target reviews are conservative suggestions, not a proprietary metabolism model: require 14 user-confirmed complete food days, at least three distinct weigh-in days per week, tolerable fatigue/hunger and no recent accepted change. Edited food days become incomplete. Suggestions are at most 100 kcal, subject to the calorie guard, and require explicit acceptance. Medical restrictions are not interpreted automatically. No AI meal-photo guesses, smartwatch integration, social feed or app-store binary. Hosting/email/cloud costs depend on provider plans.

Fonts are self-hosted Fontsource packages (Barlow Condensed and Source Sans 3), with their bundled license files; no Google Fonts network request at runtime. There are no advertising or analytics integrations.

## Verification and remaining deployment work

Automated tests cover recipe yields/snapshots, missing nutrients, date boundaries, target exclusions, equipment/goal/duration selection, progression eligibility and backup validation/deduplication. Browser smoke journeys cover onboarding, logging/reloading/completing workouts, Bosnian food logging, recipe creation, weight history, language switching, mobile layout, failed food-network requests and export/recovery.

Live Supabase authentication, two-device synchronization, RLS against a deployed database, account deletion and real iPhone/Android installation require an actual configured project and devices. They have not been verified merely by passing the frontend build. Production readiness is not claimed.

### Observed locally on 2026-11-26

- Automated checks cover complete-day invalidation, conservative weekly review guards, batch grocery quantities, camera cleanup, progression/repeat reset invariants, calendar linkage, real IndexedDB persistence with a simulated cloud boundary, and cloud request deadlines. These are not a substitute for live deployed Supabase acceptance.
- Final integrated verification: all 70 Vitest tests passed; TypeScript and the production PWA build passed. The superseded boolean progression helper and its two tests were removed in favour of the concrete progression/repeat suite.
- New feature verification: 96 Vitest tests passed, including warm-up exclusions, cooked-yield nutrient/grocery conservation, conservative label parsing and owner-isolated private image persistence. Browser smoke used synthetic images, not personal photos: actual OCR recognized kcal/macros and left a misread fibre value unknown; manual correction, serving conversion, mandatory final review and saved-food reload worked. Photo save/reload, two-photo comparison and individual download worked at a 390 px viewport. Warm-up insertion/reload and batch scaling/measured-yield persistence were exercised through the UI.
- Browser journeys verified workout persistence/completion, a 250 g grah entry, cooked-recipe yield, weigh-ins, Bosnian localization, setup resumption and actual first-run backup recovery.
- Mobile browser viewport at 390 px had no horizontal document overflow.
- The production service worker controlled the page and reopened onboarding with the browser network set offline.
- Build emits a bundle-size warning (over 500 kB uncompressed); it is not suppressed.
- No live cloud database or physical phone was used for these checks.
- Browser-storage open/read failures show a dedicated retry screen instead of onboarding; journal writes remain locked until a reload successfully reads storage.
- A browser fault-injection check confirmed that unavailable IndexedDB shows no onboarding form; reopening normally preserved the existing weight and journal.
- Mobile-browser goal checks verified all three muscle/fat-loss/strength selections persist after reload, empty selections are blocked, and existing food/workout/weight history remains unchanged.
- New browser journeys verified a generated seven-day plan and its grocery totals, planned-portion diary logging, saved favourites, invalidation of complete-day confirmation after new food, weekly check-in persistence, movable calendar/location persistence, linked completion, repeat reset, direct dumbbell-RDL video link, reminder preferences and actual `.ics` export.
- Camera-denied fallback was observed; successful camera decoding still needs actual camera/phone testing.
- Exporting the expanded journal and restoring it in the production app retained meal plans and reminder settings, then reopened offline.
- The reminder Edge Function passed Deno type checking and local HTTP checks (401 without authorization; 503 with authorization but missing server configuration). No live push was sent.
