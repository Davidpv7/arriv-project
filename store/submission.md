# Store submission: privacy answers and listing text

Drafted 3 Dec 2026, updated 10 Dec 2026 for version 1.0.2 (Google and Apple sign-in, owner dashboard) and to add what `expo-updates` sends (in the app since 1.0.1). Lines marked **1.0.3** are for crash reports (Sentry): add them when you submit that version, not before. Written from the database schema, `app.json` and the privacy policy (`/privacy`). Copy these into App Store Connect and Google Play Console. If the app starts collecting something new (analytics, crash reports, location, payments), update this file, the privacy policy and both store forms together.

What the answers are based on:

- Sign-in is by email and password, Google or Apple. All three are on iPhone, Android and web, so the app meets Apple's rule about offering a private option next to Google.
- Google and Apple send a name and email address. Google also sends a profile picture link, which Arriv doesn't use.
- The owner dashboard counts totals (people joining, people active, top home countries and cities) from records we already keep. That is why **Analytics** is a purpose for a few types below. Nothing goes to another company.
- `expo-updates` (over-the-air fixes) sends Expo a random install ID each time it checks for an update and, if the app failed to launch, the error text and the IDs of the failed updates. Expo says to declare this as a device ID and crash data: https://docs.expo.dev/eas-update/store-privacy-declarations/
- **No** third-party analytics, advertising or tracking SDKs, and no separate crash reporting tool before 1.0.3.
- **1.0.3:** Sentry receives crash reports (iPhone, Android and web) and stores them in Germany. They hold the error, where it happened in our code, the device model, system and app version, technical details such as memory and battery, and, for crashes in native code, a random install ID and the app's permissions. They never hold the account, messages, documents, web addresses or screen contents, and Sentry is set not to store IP addresses or location. No advertising, replay, tap tracking or performance tracking. What is sent is decided in `src/lib/crashReporting.ts` and `src/lib/crashScrub.ts`. No location permission. Camera and photos are used only when the person picks a photo or document.
- Location data (EXIF) is removed from photos before upload.
- Data is stored by Supabase in Sydney. Expo, Apple and Google deliver push notifications, and Expo delivers app updates. From 1.0.3, Sentry receives crash reports. These are service providers, not "sharing" or "third parties" in the store forms' terms.
- People can delete their account in Settings.

---

## 1. Apple: App Privacy

**Do you or your third-party partners collect data from this app?** Yes.

For every type below:

- **Linked to the user's identity:** Yes, except **Crash Data** and **Other Diagnostic Data**: No
- **Used for tracking:** No
- **Purpose:** App Functionality. For **User ID** and **Other User Content**, tick **Analytics** too (new in 1.0.2). For **Device ID**, also tick **Analytics** (Expo counts installs per update).

| Apple category | Data type             | What it is in Arriv                                                                                                                                                                                               |
| -------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contact Info   | Email Address         | Sign-in email, typed or sent by Google or Apple                                                                                                                                                                   |
| Contact Info   | Name                  | Display name on the profile                                                                                                                                                                                       |
| User Content   | Photos or Videos      | Profile photo, post photos, photos in chats and in the Backpack                                                                                                                                                   |
| User Content   | Other User Content    | Posts, comments, Journey stamps and notes, documents (PDF, Word) in the Backpack and chats, bio, home country, city, arrival date, visa subclass, occupation on a skilled visa stamp (optional, from 22 Dec 2026) |
| User Content   | Customer Support      | Reports someone sends about content or people                                                                                                                                                                     |
| Messages       | Other User Messages   | Chat messages                                                                                                                                                                                                     |
| Identifiers    | User ID               | Account ID and @handle                                                                                                                                                                                            |
| Identifiers    | Device ID             | Push notification token (only if notifications are allowed), and the random install ID sent to Expo when checking for updates and, from 1.0.3, the one in crash reports                                           |
| Diagnostics    | Crash Data            | Launch error text and failed update IDs sent to Expo. **1.0.3:** crash reports sent to Sentry. Purpose: App Functionality                                                                                         |
| Diagnostics    | Other Diagnostic Data | **1.0.3:** device model, system version, memory and battery level in a crash report. Purpose: App Functionality                                                                                                   |

**Do not declare:**

- **Location:** the app never reads device location. The city is typed or picked by the person, so it's covered under Other User Content.
- **Sensitive Info:** Apple's list (ethnicity, health, religion, sexual orientation and so on) doesn't include nationality or visa status.
- **Usage Data:** the app doesn't record what people tap or view. The dashboard only counts accounts, sign-ins and posts that already exist.
- **Performance Data:** none collected. Before 1.0.3, the same goes for Other Diagnostic Data.
- **Purchases, Financial Info, Health, Contacts, Browsing/Search History:** none collected.

**Privacy policy URL:** https://arrivsocial.com/privacy

---

## 2. Google Play: Data safety

### Overview questions

| Question                                                                   | Answer                                                                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Does your app collect or share any of the required user data types?        | Yes                                                                                                               |
| Is all of the user data collected by your app encrypted in transit?        | Yes                                                                                                               |
| Which ways do you provide for users to request that their data is deleted? | "My app provides a way for users to request that their data is deleted" + delete-account URL (see the note below) |
| Shared with third parties?                                                 | No, for every type (service providers acting for you don't count as sharing)                                      |

**Delete-account URL:** https://arrivsocial.com/delete-account. This public page (no sign-in) explains how to delete an account in the app or on the web, what to do if you can't sign in (reset the password, then delete in Settings; email hello@arrivsocial.com only if you've lost access to your email), and what is deleted and kept.

### Data types

For every type below:

- **Collected:** Yes. **Shared:** No.
- **Processed ephemerally:** No
- **Required or optional:**
  - Required: email, name, user IDs, device or other IDs, crash logs, diagnostics (1.0.3)
  - Optional: everything else
- **Purposes:**
  - App functionality: every type except crash logs and diagnostics
  - Account management: email, name, user IDs
  - Analytics: user IDs and other info (new in 1.0.2: the owner's totals of people joining and active, and of countries and cities), device or other IDs and crash logs (what Expo receives when the app checks for updates and, from 1.0.3, crash reports), diagnostics (1.0.3)
  - Fraud prevention, security and compliance: email, user IDs, messages, other user-generated content (used to review reports)

| Google section           | Data type                    | What it is in Arriv                                                                                                                 |
| ------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Personal info            | Name                         | Display name                                                                                                                        |
| Personal info            | Email address                | Sign-in email, typed or sent by Google or Apple                                                                                     |
| Personal info            | User IDs                     | Account ID and @handle                                                                                                              |
| Personal info            | Other info                   | Home country, city, arrival date, visa subclass, occupation on a skilled visa stamp (optional, from 22 Dec 2026)                    |
| Photos and videos        | Photos                       | Profile, post, chat and Backpack photos                                                                                             |
| Files and docs           | Files and docs               | Backpack documents and files sent in chats                                                                                          |
| Messages                 | Other in-app messages        | Chat messages                                                                                                                       |
| App activity             | Other user-generated content | Posts, comments, Journey stamps and notes, reports                                                                                  |
| App activity             | Other actions                | Joining communities, connections, blocks, likes                                                                                     |
| Device or other IDs      | Device or other IDs          | Push notification token, and the random install ID sent to Expo when checking for updates and, from 1.0.3, the one in crash reports |
| App info and performance | Crash logs                   | Launch error text and failed update IDs sent to Expo. **1.0.3:** crash reports sent to Sentry                                       |
| App info and performance | Diagnostics                  | **1.0.3:** device model, system version, memory and battery level in a crash report                                                 |

**Do not declare:** Location, Financial info, Health and fitness, Contacts, Calendar, Audio, Web browsing, Diagnostics before 1.0.3.

---

## 3. Age rating and content questions

### Apple: age rating questionnaire

- Answer **None** for violence, sexual content, profanity, drugs, gambling, horror, medical and similar content. Arriv doesn't create any of this, and members' posts fall under the user-generated content question.
- **User-generated content:** Yes
- **Messaging and chat:** Yes
- **Unrestricted web access:** No
- **Gambling or contests:** No
- **Age assurance / parental controls:** No

Arriv itself is **18+** (the sign-up notice and terms say so). If the questionnaire gives a lower rating, that's fine. If App Store Connect offers to set a higher age rating than the calculated one, choose 18+.

### Google: content rating (IARC)

- **Category:** Social / Communication
- **Users can interact or exchange content:** Yes
- **Shares the user's current physical location:** No
- **Digital purchases:** No
- **Violence, sexual content, gambling and so on:** No

### Google: child safety standards

Required for social apps (Publishing overview → Child safety standards).

- **Safety standards URL:** https://arrivsocial.com/child-safety
- **Contact:** another email address → hello@arrivsocial.com
- **Terms:** tick both. Reports: Report → "Something else", or email. The page commits to reporting CSAM to the ACCCE (Australian Federal Police).

### Google: other App content forms

- **Target audience:** 18 and over only
- **Ads:** No
- **News app:** No
- **Government app:** No
- **Financial features:** None
- **Health:** None
- **Account creation methods (in Data safety):** username and password, and OAuth (Google and Apple).
- **App access:** "All or some functionality is restricted". Give the reviewer demo login: review@arrivsocial.com and its password (see section 6 and `store/review-account/`).

---

## 4. App Store listing (Apple)

**Name** (30 max): `Arriv: Visa Community`

**Subtitle** (30 max): `Your visa life in Australia`

**Category:** Social Networking. Secondary: Lifestyle.

**Keywords** (100 max; Apple already indexes the words in the name and subtitle, so they're not repeated):
`migrant,expat,working holiday,student,backpacker,newcomer,immigrant,moving,documents,journey,PR`

**Promotional text** (170 max):

> Moving to Australia, or already here? Meet people on the same visa path, ask questions and keep your documents safe in one private place. No ads, no tracking.

**Description:**

> Arriv is a community for people moving to Australia on a visa: whether you're planning the move, have applied from overseas, or already live here. Meet people on the same visa path, ask questions, share what helped you, and keep your important documents in one private place.
>
> COMMUNITIES
> Join communities for your visa, your city, your language or your culture. Ask questions, share updates and help the people who arrive after you.
>
> CHAT
> Message people one to one or in group chats. Send photos and files when you need to.
>
> MY BACKPACK
> A private place for your passport, visa grant letter, police checks and other documents. Only you can open them. Sort them into folders, and send a copy to a chat only when you choose.
>
> JOURNEY
> Collect a stamp for each milestone: your visa grant, landing, your first job, a new home, PR. Not here yet? Your boarding pass counts down the days to your move. Add what's coming up and get a reminder on the day. You decide which stamps appear on your profile.
>
> VISA STATS
> See how long other members waited for their visa. The figures come from members who chose to share their dates. They aren't official, and every application is different.
>
> YOUR PRIVACY
> • Your Backpack, notes and reminders are only ever visible to you.
> • You choose who sees your visa status.
> • No ads, no tracking, and we never sell your data.
> • Delete your account at any time in Settings.
>
> IMPORTANT
> Arriv connects people. It doesn't give immigration advice, and it isn't affiliated with the Australian Government or the Department of Home Affairs. For official information, visit homeaffairs.gov.au. For advice about your situation, talk to a registered migration agent or a lawyer.
>
> Arriv is for people aged 18 and over.

**What's New** (first version): `Welcome to Arriv.`

**URLs:**

- Support URL: https://arrivsocial.com
- Marketing URL: https://arrivsocial.com
- Privacy policy URL: https://arrivsocial.com/privacy

**Copyright:** `2026 Jose David Perez Vazquez`

**Availability:** Australia, plus (9 Dec 2026): India, Nepal, Sri Lanka, Pakistan, Bangladesh, Philippines, Malaysia, Singapore, Thailand, Japan, South Korea, Hong Kong, Taiwan, Colombia, Brazil, Chile, Argentina, Mexico, Peru, United Kingdom, United States, Canada, New Zealand, South Africa. Not yet: EU/EEA (trader declaration), mainland China (ICP licence), Vietnam (local phone verification and licence for social networks), Indonesia (PSE registration), sanctioned countries. Set in App Store Connect → Pricing and Availability → Countries or Regions.

**Price:** Free.

---

## 5. Google Play listing

**App name** (30 max): `Arriv: Visa Life in Australia`

**Short description** (80 max):
`Moving to Australia or already here? Meet people on your visa path. No ads.`

**Full description:** use the Apple description above. Google doesn't support bold, and the capitalised headings and bullets work as they are.

**Category:** Social. **Tags:** Social networking, Community.

**Contact details:**

- Email: hello@arrivsocial.com
- Website: https://arrivsocial.com

**Privacy policy:** https://arrivsocial.com/privacy

**Countries:** the same list as Apple. Not yet: EU/EEA (trader declaration), mainland China (ICP licence), Vietnam (local phone verification and licence for social networks), Indonesia (PSE registration), sanctioned countries. Set in Play Console → Production (and the closed-testing track) → Countries / regions.

**Graphics to make:**

- 512×512 icon (from `docs/design/app-icon.svg`)
- 1024×500 feature graphic
- 2–8 phone screenshots

---

## 6. Notes for the reviewers

Paste into App Store Connect → App Review Information → Notes. The demo login goes in the **Sign-In Information** fields there (review@arrivsocial.com, password from your password manager), not in the notes. On Google Play, put the same login under App access.

> Arriv is a community app for people living in Australia on a visa, or planning to move here. It connects people; it does not give immigration advice, and it isn't affiliated with any government. Visa stats are reported by members who opted in, labelled as not official, and only shown for groups of 5 or more (for each month lodged, 5 or more members must have lodged that month; on skilled and employer visas, an occupation only appears once 5 or more members count it, and members choose for each post whether to show their occupation).
>
> DEMO ACCOUNT
> Please use the demo account in the Sign-In Information fields to see the app with content. It's a member of a private demo community with posts and comments, and already has a chat, Backpack documents (sample PDFs, not real documents) and Journey stamps.
>
> SIGN-IN
> People can sign in with email and password, Google, or Apple. Signing in with Google or Apple for the first time creates a new, empty account and starts a short setup. People who use Apple can hide their email address, and setup only asks them to confirm their name and choose a handle.
>
> USER-GENERATED CONTENT
> People agree to the terms and community guidelines (arrivsocial.com/terms and arrivsocial.com/guidelines) when they sign up. Any post, comment, message, profile or community can be reported from its menu, and any person can be blocked, which hides their content immediately. Reports are reviewed by the developer within 24 hours, and content or accounts that break the rules are removed.
>
> ACCOUNT DELETION
> Settings > Delete account. For people who use Sign in with Apple, the app asks Apple to confirm and then revokes Arriv's access to their Apple Account.
>
> PERMISSIONS
> The app asks for camera and photo access only when you add a photo or document, and for notification permission only when you choose to turn notifications on or set a Journey reminder.

What's left before submitting is in the launch checklist in [README.md](README.md).
