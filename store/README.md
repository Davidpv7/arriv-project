# Arriv store kit

Everything for publishing Arriv on the App Store and Google Play, in one place.

| What                                                                                                             | Where                                            |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Privacy answers (Apple App Privacy, Google Data safety), age rating answers, both store listings, reviewer notes | [submission.md](submission.md)                   |
| Apple screenshots, 1290×2796 (6.9" iPhone slot)                                                                  | [screenshots/apple/](screenshots/apple/)         |
| Apple screenshots, 1206×2622 (6.3" iPhone slot, "iPhone with Dynamic Island, medium display")                    | [screenshots/apple-6.3/](screenshots/apple-6.3/) |
| Google Play screenshots, 1080×1920, and the 1024×500 feature graphic                                             | [screenshots/google/](screenshots/google/)       |
| Google Play icon, 512×512                                                                                        | [icon-512.png](icon-512.png)                     |
| Reviewer login (`review@arrivsocial.com`): how it was made, how to remove it                                     | [review-account/](review-account/)               |
| Scripts that remake the screenshots                                                                              | [screenshot-tools/](screenshot-tools/)           |

The app icon itself lives in `assets/images/icon.png` (source: `docs/design/app-icon.svg`). The public pages the stores link to are https://arrivsocial.com/privacy, `/terms`, `/guidelines` and `/delete-account`.

## Launch checklist

**Both stores**

- [x] Operator named in the privacy policy and terms (Jose David Perez Vazquez, as an individual)
- [x] Privacy answers and listing text ([submission.md](submission.md))
- [x] Reviewer demo account with sample content
- [x] Delete-account page
- [x] Screenshots and feature graphic
- [ ] Final check of the app on iOS, Android and web

**Apple (App Store Connect)**

- [x] Paste the listing, App Privacy and age rating answers (5 Dec 2026; age rating overridden to 18+)
- [x] Upload `screenshots/apple-6.3/` in order (1 → 6); the iPhone slot now asks for 1206×2622
- [x] Add the reviewer login and notes (App Review Information); release set to manual
- [x] Build 1.0.0 (3), from `main` after the legal fixes. Released; 1.0.1 live since 10 Dec 2026
- [ ] Availability: Australia plus 24 countries where most visa holders come from (list and exclusions in [submission.md](submission.md), section 4), on both stores. Price: free.
- [ ] 1.0.2: update App Privacy and the reviewer notes ([submission.md](submission.md), sections 1 and 6), then submit for review

**Google Play (Play Console)**

- [x] Create the developer account (done by 3 Dec 2026)
- [x] Verify access to an Android device (Play Console app, signed in on a real Android phone; an emulator doesn't count)
- [x] Upload the first production build (`.aab`) by hand: 1.0.0 (2), sent to closed testing review 5 Dec 2026
- [x] Android push checked on a real phone (9 Dec 2026, internal testing)
- [ ] 1.0.2: update Data safety ([submission.md](submission.md), section 2)
- [ ] Closed test: at least 12 testers for 14 days in a row
- [x] Paste the listing, Data safety and content rating answers; App access → reviewer login; child safety standards (`/child-safety`)
- [ ] Upload `screenshots/google/`, `feature-graphic.png` and `icon-512.png` (re-upload the phone screenshots: the first set showed a dev-server button)
- [ ] Apply for production access, then publish

**Over-the-air updates (EAS Update)**

- [ ] New production build on both stores that includes `expo-updates`: **1.0.1** (9 Dec 2026). Apple closed the 1.0.0 train once 1.0.0 (3) was approved (ITMS-90186 / ITMS-90062), so every new upload needs a higher `version`. On Apple, create version 1.0.1 in App Store Connect to submit it for review; on Google it's the next closed-testing build. Builds without `expo-updates` can never receive an update.
- [ ] Google Play service account for `eas submit` (steps below)

## Shipping fixes

First decide what kind of change it is:

| Change                                                                                              | How it reaches people                                                           |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Database only (migration, RLS, Edge Function)                                                       | Deploy to Supabase. Live at once; keep it additive (old app versions still run) |
| Web                                                                                                 | Redeploy the web app                                                            |
| JS/TS only (screens, logic, text, styles)                                                           | Over the air, minutes: `npm run update:production -- "what it fixes"`           |
| Native (new native package, permission, `app.json` plugin, icon/splash, Expo SDK upgrade, `expo-*`) | Store release with a **new version number** (below)                             |

### Over the air (JS-only fixes)

1. Merge the PRs, then `git checkout main && git pull`.
2. `npm run update:production -- "Fix crash when opening an empty chat"`. The script refuses to run off `main` or with local changes, bundles with the EAS **production** environment (the local `.env` points at local Supabase) and checks the bundle points at hosted Supabase and sends crash reports before publishing. Afterwards it uploads the source maps to Sentry.
3. People get it the next time they fully close and reopen Arriv (it downloads in the background, then applies on the next launch).

Updates go only to builds with the same `version` in `app.json` (`runtimeVersion` policy `appVersion`). That's what keeps a JS update from landing on a build that lacks a native package it needs, so **any native change must come with a version bump** (1.0.0 → 1.0.1). To roll back a bad update: `npx eas-cli update:rollback` (or republish the previous commit).

Apple allows over-the-air bug fixes and small changes, not changing what the app is or adding big features that skip review. Ship big features as store releases.

### Store release (native changes, or a batch of features)

1. Merge everything, bump `version` in `app.json` (1.0.0 → 1.0.1). Build numbers bump themselves (`autoIncrement`, remote version source).
2. `npx eas-cli build --platform all --profile production` (≈15–30 min per platform, plus queue).
3. `npx eas-cli submit --platform ios` → App Store Connect: new version, "What's New", pick the build, submit (review ≈ 24–48 h).
4. `npx eas-cli submit --platform android` → goes to the closed-testing track (`alpha` in `eas.json`). Once Arriv is in production, change `track` to `production` (and use `"releaseStatus": "draft"` if you'd rather press Roll out yourself).

### Crash reports (Sentry)

Crashes from iPhone, Android and web arrive in the `arriv` project at https://jose-david-perez-vazquez.sentry.io, stored in Germany.

- **What is sent** is decided in `src/lib/crashReporting.ts` (which parts of Sentry run) and `src/lib/crashScrub.ts` (which fields leave the device). If you change either, update the privacy policy and [submission.md](submission.md) too.
- **Crashes in native code skip that filter.** The phone sends them itself, so Sentry removes the rest when they arrive. Keep these on in Sentry: Settings → Security & Privacy (data scrubber, default scrubbers, no IP addresses), and in the `arriv` project, Security & Privacy → Advanced Data Scrubbing (removes location, time zone, language, battery temperature, storage and network type, plus links and emails in messages).
- **`EXPO_PUBLIC_SENTRY_DSN`** must be set in EAS (production and preview) and in Vercel. Without it, crash reports are off. It isn't a secret.
- **`SENTRY_AUTH_TOKEN`** must be set in the same places, and is a secret. It uploads the source maps that make reports readable. Without it, EAS store builds fail; the web build still works, but its reports are hard to read. Use **sensitive** visibility in EAS, not secret, because over-the-air updates need to read it.

### Google Play service account (one-off, for `eas submit`)

The key is a secret and the repo is public, so it lives in EAS credentials, never in the repo.

1. Google Cloud console → the project linked to Play Console → IAM & Admin → Service accounts → create one (e.g. `eas-submit`), then Keys → Add key → JSON. Enable the **Google Play Android Developer API** for that project.
2. Play Console → Users and permissions → Invite new user → the service account's email → App permissions: Arriv → **Release apps to testing tracks** and **Release to production…** (plus "View app information").
3. `npx eas-cli credentials --platform android` → production → Google Service Account → **Upload a Google Service Account Key for Play Store submissions** → pick the JSON. Then delete the downloaded file.

## Remaking the screenshots

Do this when the app's look changes. The screenshots use the fictional local seed people (Ana, Mateo), never production data.

1. Start the local database and load sample content (local only):
   ```sh
   npx supabase db reset
   psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f store/screenshot-tools/local-sample-content.sql
   python3 -I store/review-account/backpack.py http://127.0.0.1:54321 <local publishable key> ana@arriv.test arriv-demo-1 store/screenshot-tools/ana-documents.json
   ```
   `npx supabase status` prints the local publishable key.
2. Start the web app: `npx expo start --web` (port 8081).
3. `npm run store:capture` captures the raw screens as Ana (needs Google Chrome; set `CHROME_PATH` if it's somewhere else).
4. `npm run store:frame` frames them into `screenshots/apple/`, `screenshots/apple-6.3/` and `screenshots/google/` and redraws the feature graphic.

To change a headline, or the order, edit `SHOTS` in [screenshot-tools/frame.js](screenshot-tools/frame.js). To change which screens are captured, edit `SHOTS` in [screenshot-tools/capture.js](screenshot-tools/capture.js). Leave Visa stats out: showing it would mean made-up figures.
