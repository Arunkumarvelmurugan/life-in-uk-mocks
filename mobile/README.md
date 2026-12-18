# Life in UK Mocks - phone app

Capacitor app for Android and iOS. It reuses the website's theme and test screen
from `../src`, so install the website's packages first (`npm install` in the
project root), then in this folder:

| Command | What it does |
|---|---|
| `npm run dev` | Preview in a browser at http://localhost:5174 |
| `npm run android` | Build and run on an Android phone or emulator |
| `npm run icons` | Rebuild icons and splash screens from the logo |

Stage 1 contains the free Mock Test 1 only, with progress saved on the phone.

**Never bundle paid tests.** `scripts/export-free-test.mjs` copies only Mock
Test 1 into the app; anything inside the app package can be unpacked.

Android command-line builds need the Java runtime that ships with Android Studio
(set `JAVA_HOME` to its `jbr` folder) and `ANDROID_HOME` set to the SDK.

## Google Play purchases (stage 4)

Members buy Premium (monthly subscription) or Lifetime (one-time) through Google
Play. RevenueCat sits between Google and us, so we never handle Google's receipts
ourselves.

How it fits together:
1. The app opens Google Play's purchase sheet (`src/purchases.ts`, `src/screens/Upgrade.tsx`).
2. Right after, the app asks our server to sync (`POST /api/mobile/purchase/sync`).
3. The server asks RevenueCat what the member owns and updates `users`
   (`src/lib/play-billing.ts`). The app never tells the server what was bought.
4. RevenueCat also calls `/api/webhooks/revenuecat` on every renewal, cancellation,
   expiry and refund, so plans stay right even if the app is closed.

Setup (one time, needs the Google Play and RevenueCat accounts):
- Run `scripts/add-google-play-billing.sql` in the Supabase SQL Editor.
- Play Console: create a subscription `premium_monthly` (base plan `monthly`, 1 month,
  GBP 7.99) and a one-time product `lifetime` (GBP 12.99).
- RevenueCat: add the Android app (package `uk.co.lifeinukmocks.app`) with a Google
  service-account key; create products for the two above; create entitlements named
  exactly `premium` and `lifetime`; in the `default` offering add a Monthly package
  (`$rc_monthly` -> premium) and a Lifetime package (`$rc_lifetime` -> lifetime).
- RevenueCat webhook: URL `https://www.lifeinukmocks.co.uk/api/webhooks/revenuecat`,
  Authorization header value `Bearer <REVENUECAT_WEBHOOK_AUTH>`.
- Vercel settings: `REVENUECAT_SECRET_API_KEY` (RevenueCat secret key, `sk_...`) and
  `REVENUECAT_WEBHOOK_AUTH` (a long random text you make up).
- `mobile/.env`: `VITE_REVENUECAT_ANDROID_KEY` = RevenueCat's public Android SDK key
  (`goog_...`). Empty means the app shows no purchase buttons.

Test the logic without any accounts: `node scripts/test-revenuecat-entitlements.mjs`
(run from the project root).

Pass Guarantee for Play purchases: refund the order in Play Console; RevenueCat then
reports it refunded and the webhook removes the Lifetime access.
