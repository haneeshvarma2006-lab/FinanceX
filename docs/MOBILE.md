# The phone app

`apps/mobile` is a native app (Expo and React Native): one set of screens for
Android and iPhone, in the website's colours and with its money code
(`packages/tokens`, `packages/domain`). It talks to `/api/v1` with a session
token kept in the phone's keystore.

**In it:** sign-in and sign-up, with Google once the server has its keys, Today,
"Can I buy it?" (also before sign-up), splitting with friends, the month as a story,
tasks, habits, accounts, payments and transfers, budgets, bills, automatic
tracking, statement import, bill scanning, goals, notes, the trading journal,
account deletion. **Not yet:** rules, working offline.

## Google sign-in

Google refuses to run inside an app, so it happens in the phone's browser, which
then opens `nestedflow://signed-in?code=…`. Another app could catch that link, so
the code only works with a secret that never left the app
(`src/modules/identity/app-sign-in.ts`). The app hides the button until the server
has `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (`docs/DEPLOY-CLOUDFLARE.md`).

## Automatic tracking

`modules/payment-alerts` (Android only) reads new notifications, once the person
turns on its switch in Android's settings, and only from the apps they ticked: the
ones that pay by UPI, and the messages app for bank SMS. It drops all but payments
and sends those to the account's private address. No iPhone app can do this: Apple
does not allow it.

Some phones block the install of apps that can read notifications when they do not
come from a store: this is the build for Google Play. `-PnoAlerts` builds one that
cannot read them at all, to send as a file. In both builds a bank
message can be shared to the app instead (`ShareActivity` in `modules/reader`), which
opens "Add a payment" filled in from it.

## Statements and bills

`modules/reader` reads them on the phone: a PDF's words with PDFBox on Android
and PDFKit on iPhone, a photo with ML Kit and with Apple's Vision. Both give
words and where they are printed; `packages/domain/src/finance` turns those into
payments, for the website too. Only the payments go to the server, never the file.
ML Kit would report its use to Google; the module's manifest takes that out.

## Left today, on the home screen

`modules/left-today` (Android only) is a widget with what is left to spend today. The
app hands it the numbers whenever Today loads; the widget asks nobody and needs no
permission. On a later day it spreads what was free over the days left. Signing out
empties it.

## Building

Needs JDK 17 and the Android SDK (`ANDROID_HOME`).

```sh
cd apps/mobile
pnpm run prebuild -p android        # writes android/, which is not committed
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a \
  -Pandroid.injected.signing.store.file=/path/to/nested-flow.jks \
  -Pandroid.injected.signing.store.password=… \
  -Pandroid.injected.signing.key.alias=app \
  -Pandroid.injected.signing.key.password=…
```

- Always sign with the same key: a phone refuses an update signed with another.
  The key is not in this repository and must never be.
- Raise `versionCode` in `app.config.ts` for every build people install.
- Builds before 1.3 were `dev.workers.skrally.nestedflow`. To send an update to somebody who
  has one, prebuild with `APP_ID` set to that: it installs over the old app and keeps
  them signed in. With the new ID the phone sees an app it has never met.
- `EXPO_PUBLIC_ORIGIN` points a build at another server.

## Tests

`.github/workflows/android.yml` builds the app and uses it on an Android
emulator (`test/phone.mjs`). `.github/workflows/ios.yml` does the same on Apple's
simulator (`test/iphone.yaml`) and builds the app for a real iPhone, unsigned: it
installs on one only after an Apple developer account signs it. The endpoints are
covered by `tests/integration/phone-app.test.ts`.
