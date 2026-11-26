# Reminders

Three explicit routes, with no claim that a browser timeout can wake a closed phone app:

1. **In-app reminders:** save times in Settings. When the app is open, scheduled unfinished training and an unlogged weekly weigh-in appear as due notices.
2. **Phone calendar:** export an `.ics` file and import it in the phone calendar. Training events have alarms; weigh-ins recur weekly. Calendar applications control permission and alert delivery. Exports are snapshots: moving/deleting a workout or disabling reminders in Snaga does not edit already imported calendar entries. Delete/reimport old entries in the calendar.
3. **Web push:** requires HTTPS, a supported browser, explicit notification permission, Supabase, VAPID keys, the SQL migration, an Edge Function and a scheduled invocation. iOS web push requires a supported iOS version and an installed Home Screen web app. Delivery is not guaranteed by frontend code alone.

## Optional private web-push setup

No server has been deployed, no keys generated and no notification permission granted automatically.

1. Configure cloud sync as documented in README.md and apply the latest `supabase/schema.sql`.
2. Apply `supabase/reminders.sql` as postgres. Endpoints and delivery records are private; the browser can register/remove only the authenticated owner's subscriptions through RPCs. Only supported browser-vendor HTTPS push endpoints are accepted, not arbitrary destination URLs.
3. Generate VAPID keys on your own machine using `npx web-push generate-vapid-keys`. Keep the private key out of frontend files and git.
4. Add only the public key as `VITE_VAPID_PUBLIC_KEY` in `.env` and rebuild the frontend.
5. Configure Edge Function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a real `mailto:` contact), and a long random `REMINDER_CRON_SECRET`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put service-role or cron secrets in `VITE_` variables.
6. Deploy `supabase/functions/send-reminders` through your own Supabase CLI/project. The function checks a private bearer secret itself, so configure its gateway `verify_jwt = false` for this function; never disable authentication globally. Invoke only with POST and `Authorization: Bearer <REMINDER_CRON_SECRET>`.
7. Configure a private cron scheduler (for example Supabase Cron/pg_net using Vault-stored URL and bearer secret) to POST to the function every five minutes. Do not paste secrets into committed SQL. The function considers today's local configured times and sends at most one reminder of each kind per device/day. A missed scheduler run may result in a late same-day reminder.
8. Open the deployed installed app, sign in, set reminder preferences, then choose **Enable push on this device**. Review the browser permission prompt yourself. Registration is not proof of end-to-end delivery: verify receipt on each real phone with the app closed.

The sender claims each device/day/kind before sending to avoid duplicate scheduled runs. Failed deliveries release the claim for retry; expired subscriptions are removed. A worker crash after claiming but before delivery may skip that reminder rather than send duplicate notifications. This is a reminder service, not an alarm or medical-safety system. For a larger deployment, replace direct delivery claims with a durable job queue and monitoring.

Push payloads contain generic reminders, not weights, meal details or health notes. Cloud providers and OS lock-screen settings still control visibility. Removing an account cascades its subscriptions; disabling a device unsubscribes the browser and removes the registration. On shared devices disable push before changing accounts, and use the sign-out flow rather than just closing the tab.

## Required real-device checks (not yet performed)

- Permission denied: no subscription created, manual/calendar route remains usable.
- Enable/disable permission on iPhone and Android, installed app and browser tab.
- Closed-app training and weekly weigh-in delivery at the selected local time.
- Timezone change, DST boundary, already-completed workout and already-logged weight.
- Sign-out/account switch: no notification from the old account afterward.
- Notification tap opens Training or Progress, never an external URL.
- Exported calendar events import with the chosen timezone and only intended recurring weigh-ins.
