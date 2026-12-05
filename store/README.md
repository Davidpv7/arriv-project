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
- [x] Build 1.0.0 (3), from `main` after the legal fixes
- [ ] Availability: Australia only. Price: free.
- [ ] Submit for review

**Google Play (Play Console)**

- [x] Create the developer account (done by 3 Dec 2026)
- [x] Verify access to an Android device (Play Console app, signed in on a real Android phone; an emulator doesn't count)
- [x] Upload the first production build (`.aab`) by hand: 1.0.0 (2), sent to closed testing review 5 Dec 2026
- [ ] Closed test: at least 12 testers for 14 days in a row (check Android push on a real phone here)
- [x] Paste the listing, Data safety and content rating answers; App access → reviewer login; child safety standards (`/child-safety`)
- [ ] Upload `screenshots/google/`, `feature-graphic.png` and `icon-512.png` (re-upload the phone screenshots: the first set showed a dev-server button)
- [ ] Apply for production access, then publish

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
