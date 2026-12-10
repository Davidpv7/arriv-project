# Google and Apple sign-in

How to set up "Continue with Google" and "Continue with Apple", and how to switch them on. `<project-ref>` is the hosted Supabase project's reference (Project Settings → General). Keys and secrets never go in this repo: it's public.

How it works: Google uses the browser on every platform. Apple uses its own sheet on iPhone, and the browser on Android and web. Launch both together: Apple expects an iPhone app with Google sign-in to offer a privacy-friendly option too.

## 1. Google

1. Open [Google Cloud console](https://console.cloud.google.com), choose the Arriv project (the one Firebase made), then **Google Auth Platform**.
2. **Branding:** app name Arriv, support email, home page `https://arrivsocial.com`, privacy policy `/privacy`, terms `/terms`, authorised domain `arrivsocial.com`.
3. **Audience:** External, then **Publish app**. In testing mode, only listed test users can sign in.
4. **Clients → Create client → Web application** (the right type for the phone apps too, because sign-in runs in the browser):
   - Authorised JavaScript origin: `https://arrivsocial.com`
   - Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
5. Supabase dashboard → **Authentication → Sign In / Providers → Google**: switch it on, paste the Client ID and Client secret, save.

## 2. Apple

In [Apple Developer → Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources):

1. **Identifiers → `app.arriv`**: tick **Sign in with Apple**, save.
2. **Identifiers → + → Services IDs**: identifier `app.arriv.web`. Open it, tick Sign in with Apple → Configure: primary App ID `app.arriv`, domain `<project-ref>.supabase.co`, return URL `https://<project-ref>.supabase.co/auth/v1/callback`.
3. **Keys → +**: tick Sign in with Apple, primary App ID `app.arriv`. Download the `.p8` file (only possible once) and note the Key ID and Team ID. Keep it in the password manager.
4. **Services → Sign in with Apple for Email Communication**: add the address Arriv's emails come from. Without it, emails to people who hide their address don't arrive.
5. Make the client secret: `node scripts/apple-client-secret.js <path to .p8> <Key ID> <Team ID>` checks the key with Apple and copies the secret to the clipboard. **It lasts 180 days; run this again before then,** or Apple sign-in on Android and web stops. The iPhone sheet doesn't use it.
6. Supabase dashboard → **Authentication → Sign In / Providers → Apple**: switch it on, Client IDs `app.arriv.web,app.arriv` (web one first), paste the secret.
7. Supabase dashboard → **Edge Functions → Secrets**: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (the whole `.p8` text). `delete-account` uses them to disconnect Arriv from someone's Apple Account.

## 3. Switch it on

Merge only when we're ready to build: the app version goes to 1.0.2, and from then on over-the-air updates from `main` no longer reach people on 1.0.1.

1. Supabase → Authentication → URL Configuration: check the redirect URLs include `arriv://**` and `https://arrivsocial.com/**`.
2. Apply the `oauth_names` migration and deploy `delete-account`.
3. Set `EXPO_PUBLIC_AUTH_GOOGLE` and `EXPO_PUBLIC_AUTH_APPLE` to `true` in EAS (preview and production) and in Vercel.
4. To test before release: `npx eas-cli build --platform ios --profile testflight` switches both buttons on for that build only, and it gets no production updates. Never submit that build for App Store review.
5. Build 1.0.2 for both stores and run the checks below before releasing.
6. Paste the new privacy answers and reviewer notes from `store/submission.md` into both stores when submitting 1.0.2.

## 4. Checks on real devices

- [ ] New account with Google, and with Apple: iPhone, Android and web
- [ ] Apple with "Hide My Email": the name step asks for a name, and emails arrive
- [ ] Someone with an email account uses Google with the same address: same account, nothing lost
- [ ] Closing the Google page or the Apple sheet returns to sign-in with no error
- [ ] iPhone: deleting an Apple account opens Apple's sheet above the confirm box, and Arriv disappears from Apple Account → Sign in with Apple
