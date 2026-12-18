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
