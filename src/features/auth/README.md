# Auth and sync

Optional sign-in with Firebase Auth, and sync of presets, shortlisted cards and
favourites through Firestore. Everything works signed out: items live in
localStorage. Signing in merges this device's items with the synced copy.

## Use from other features

Import from `src/features/auth/local-store.ts`. These helpers never load Firebase.

- `setFavourite(id, on)`, `isFavourite(id)`, `listFavourites()`
- `setShortlisted(cardId, on)`, `isShortlisted(cardId)`, `listShortlist()`
- `savePreset(tool, name, data)`, `deletePreset(tool, name)`, `listPresets(tool?)`
- Listen for `SYNC_CHANGE_EVENT` on `window` to re-render after a change or a sync.

Rules for ids: start with a letter or digit; then letters, digits and `:_./%-`.
A tool id looks like `money/sip`. Preset data is a flat map of strings (500
characters at most), numbers, booleans or null, with up to 50 fields.

## How sync works

- Each item has `updatedAt`. A removal is kept as a tombstone for 90 days.
- Merge: newer item wins; on a tie, the removal wins. The merge is commutative
  and idempotent (`sync-model.test.ts`).
- Sync runs in a Firestore transaction on sign-in and 2 seconds after each
  local change. Firebase loads only for browsers that signed in before.

## Files

- `config.ts`: reads `PUBLIC_FIREBASE_*`. Missing values hide sign-in.
- `sync-model.ts`: pure merge and validation. `local-store.ts`: device storage.
- `firebase-client.ts`, `background-sync.ts`: browser-only Firebase code.
- `AuthSync.astro`: included by `BaseLayout`; starts background sync.
- `firestore.rules`, `firebase.json`: security rules (owner-only access).
- Page: `src/pages/account/index.astro` (sign-in, export, delete my data).

## Firebase console setup

1. Authentication, Sign-in method: enable Google, GitHub, Microsoft and
   Email link (passwordless). GitHub and Microsoft need an OAuth app each,
   with the callback URL that the console shows.
2. Authentication, Settings, Authorized domains: add `oriz.in`,
   `www.oriz.in` and `oriz-in.whyiswhen.workers.dev`.
3. Deploy the rules from this folder:
   `firebase deploy --only firestore:rules --project <project-id>`.

Spark plan limits (<https://firebase.google.com/docs/auth/limits>): 5
email-link sign-ins a day, 3,000 daily active users.
