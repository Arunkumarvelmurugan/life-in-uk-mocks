# Google Play listing: Life in UK Mocks

Copy each block into Play Console. Everything here is for the first release (version 1.0).
Assets in this folder: `icon-512.png`, `feature-graphic.png`, `shot-1` to `shot-5` (phone screenshots).

## Main store listing

**App name** (max 30):
```
Life in UK Mocks
```

**Short description** (max 80):
```
Practise for the Life in the UK Test: 17 mock tests, explanations, memory tips.
```

**Full description** (max 4000):
```
Prepare for the Life in the UK Test with realistic mock tests, clear explanations and memory tips that help the facts stick.

PRACTISE THE WAY THE REAL TEST WORKS
• 17 mock tests, each with 24 questions in the style of the official test
• Every answer comes with a clear explanation
• A Memory Tip for each question, so you remember why, not just what
• See your score and pick up where you left off

FREE TO START
• Mock Test 1 is free, with no sign-in needed
• 281 Memory Tips grouped by topic: British history, government and law, culture and traditions, and geography. Free, and they work offline

UNLOCK ALL 17 TESTS
• Premium: all 17 tests, as a monthly subscription you can cancel any time in Google Play
• Lifetime: pay once and keep access for good, with our Pass Guarantee. If you complete the study plan and still don't pass, we refund your Lifetime payment (conditions apply, see our website)

BUILT FOR REAL LIFE
• Works offline: save your tests on your phone and practise anywhere
• Your answers are saved and sent when you are back online
• Daily reminder at a time you choose, to keep your practice regular
• Sign in with Google to keep your progress in step with the Life in UK Mocks website
• Delete your account any time from inside the app

IMPORTANT
Life in UK Mocks is an independent study aid. It is not affiliated with, endorsed by or connected to the UK government, the Home Office or UK Visas and Immigration. Our questions are written by us to reflect the style and level of the official test; they are not the official questions. To book the official test, go to GOV.UK.

Questions? Email support@lifeinukmocks.co.uk
```

**What's new (release notes, max 500)**:
```
First release. 17 mock tests with explanations, free Memory Tips, offline practice and a daily reminder.
```

## Store settings

| Field | Answer |
|---|---|
| App or game | App |
| Free or paid | Free (with in-app purchases and subscriptions) |
| Category | Education |
| Tags | Education, Test preparation, Citizenship |
| Contact email | support@lifeinukmocks.co.uk |
| Website | https://www.lifeinukmocks.co.uk |
| Privacy policy URL | https://www.lifeinukmocks.co.uk/privacy-policy |
| Default language | English (United Kingdom) |
| Countries | Start with the United Kingdom (the test is UK only). Add others later if you wish |

## App content declarations

| Section | Answer |
|---|---|
| Ads | No, the app contains no ads |
| App access | Mock Test 1 and Memory Tips work without signing in. Tests 2 to 17 need a paid plan: choose "All or some functionality is restricted" and give reviewers a Google account that has Premium (see the note below) |
| Target audience | 18 and over. Not designed for children |
| Content rating (IARC questionnaire) | Category: Reference, news or educational. No violence, sexual content, bad language, drugs, gambling, or user-generated content, and the app does not share location. Expected rating: PEGI 3 / Everyone |
| Data safety | See the table below |
| Government app | No. This is an independent study aid (the listing and app say so) |
| Financial features | None (no loans, banking, crypto or trading) |
| Health features | None |
| News app | No |
| Account deletion URL | https://www.lifeinukmocks.co.uk/delete-account (live once the latest website change is deployed) |
| Advertising ID | Not used (the permission was removed from the app) |

**Reviewer account note.** Google's reviewers cannot pay, so give them an account that already has access. Create a Google account for this, sign in to the app once with it, then ask me to grant it Premium in the database (I will not touch production data without you saying so). Put its email and password in Play Console > App content > App access. Never use your personal account.

## Data safety answers

All data is encrypted in transit (HTTPS). Users can ask for deletion: yes, in the app and at the web link above.
Nothing is sold, and nothing is shared with third parties for their own purposes. Payment and email providers act only for us as processors, which Google does not count as "sharing".

| Data type | Collected | Why | Optional? |
|---|---|---|---|
| Name | Yes | Account management, app functionality | Required to sign in |
| Email address | Yes | Account management, app functionality, communications (receipts, account emails) | Required to sign in |
| User IDs (our account ID, Google account ID) | Yes | Account management, app functionality | Required |
| Photo (Google profile picture) | Yes (stored on the website account) | Account management | Required to sign in |
| App activity: your test answers, scores and progress | Yes | App functionality | Required for synced progress |
| Purchase history | Yes | App functionality (RevenueCat and our server record what you bought), analytics (RevenueCat) | Required to buy |

Not collected: location, contacts, messages, photos and videos, audio, files, calendar, health, web history, crash logs and diagnostics, advertising ID, device or other identifiers for ads.
Check before submitting: RevenueCat's own guidance for this form lists only Purchase history. Re-read it at https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety if the app's purchase setup changes.

## Subscriptions and products (Play Console > Monetise)

| Product | ID | Details |
|---|---|---|
| Premium subscription | `premium_monthly`, base plan `monthly` | Auto-renewing, every 1 month, GBP 7.99. Benefits: all 17 mock tests |
| Lifetime | `lifetime` (one-time product) | GBP 12.99. Benefits: all 17 tests forever, with the Pass Guarantee |

## Before you press publish
1. Deploy the website (it is, once the latest push finishes) and open https://www.lifeinukmocks.co.uk/delete-account to confirm the page is live.
2. Upload the `.aab` from `mobile/android/app/build/outputs/bundle/release/`.
3. Add the Play app signing SHA-1 to the Android client in Google Cloud so Google sign-in works in the store build.
4. Run the pre-launch report and fix anything it flags.
