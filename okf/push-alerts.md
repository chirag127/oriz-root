---
type: Procedure
description: Opt-in web push alerts on oriz.in (Firebase Cloud Messaging, Spark plan), how they work, and the owner setup steps.
tags: [push, fcm, firebase, alerts]
generated:
  by: claude
  at: 2026-12-11
---

# Push alerts

Owner choice (2026-12-11): push alerts with an opt-in button only; error alerts go to a GitHub issue plus Telegram.

## How it works

- `components/push/GetAlerts.tsx` is the "Alerts for new guides and tools" card on `/settings/` (section
  `#alerts`, under Account and sync). Nothing runs on page load. The browser asks for permission only after
  "Get alerts" is pressed. "Stop alerts" deletes the token.
- Topics: `new-guides` and `new-tools` (`lib/push-alerts.ts` `PUSH_TOPICS`).
- Alerts need sign-in. The token is saved at `users/{uid}/push/{token}` as `{ token, topics, createdAt }`.
  The live Firestore rules already allow `users/{uid}/**` for the owner. A browser cannot subscribe itself to
  an FCM topic (that needs a server credential), and there is no Worker for it, so signed-out visitors are
  asked to sign in first.
- `public/firebase-messaging-sw.js` is a static, push-only service worker on scope
  `/firebase-cloud-messaging-push-scope` (matches no page). It has no fetch handler and caches nothing.
  Notification clicks open only same-origin links.
- `/blog/` (built in oriz-guides) has a "Get alerts" link to `/settings/#alerts`.
- `NEXT_PUBLIC_FCM_VAPID_KEY` is the Web Push public key. Empty means the SDK default key, which works in
  Chrome and Firefox but Google recommends a project key.

## Sending (`.github/workflows/push-test.yml`, manual)

- `scripts/push-send.ts` signs a service account JWT, reads every `push` doc (collection group query),
  subscribes each token with the FCM Topic Subscription API
  (`POST fcm.googleapis.com/v1/projects/{id}/registrations/{token}/topicSubscriptions?topicName=...`),
  deletes docs whose token is gone (404 / `NOT_FOUND` / `UNREGISTERED`), then sends one FCM HTTP v1 message
  per topic. It needs only Node built-ins.
- On failure the workflow opens or comments on one issue titled "push-test workflow failed" and posts to the
  Telegram ops chat (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_OPS_CHAT_ID` secrets).

## Owner steps

1. Web Push key (no API or CLI exists for this): Firebase console, project oriz-in, Project settings, Cloud
   Messaging, Web configuration, Web Push certificates, "Generate key pair". Copy the public key into
   `C:/ws/.env` as `NEXT_PUBLIC_FCM_VAPID_KEY`, then run
   `gh secret set NEXT_PUBLIC_FCM_VAPID_KEY --repo chirag127/oriz-site-in` and paste it. The next CI build uses it.
2. Service account key: Firebase console, oriz-in, Project settings, Service accounts, "Generate new private
   key" (account `firebase-adminsdk-fbsvc`). Save the JSON outside any repo, store it in `C:/ws/.env` as
   `FIREBASE_ORIZ_IN_SERVICE_ACCOUNT_JSON` (one line), and run
   `gh secret set FIREBASE_SERVICE_ACCOUNT_JSON --repo chirag127/oriz-site-in < key.json`. Delete the file.
   The `FIREBASE_SERVICE_ACCOUNT_JSON` in `C:/ws/.env` is for project `oriz-app` and cannot send for oriz-in.
3. Test: GitHub, Actions, push-test, Run workflow. Healthy log tail:
   `push-send: N saved tokens, M topic subscriptions, P pruned, sent 2 messages.`

## Limits

- FCM, topic messaging and Firestore reads here are free on Spark. Each send run reads every push doc once.
- iPhone and iPad get web push only for sites added to the Home Screen.
