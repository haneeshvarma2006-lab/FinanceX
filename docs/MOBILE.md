# The phone app

`apps/mobile` is a native app (Expo and React Native): one set of screens for
Android and iPhone, in the website's colours and with its money code
(`packages/tokens`, `packages/domain`). It talks to `/api/v1` with a session
token kept in the phone's keystore.

**In it:** sign-in and sign-up, with Google once the server has its keys, Today,
tasks, habits, accounts, payments and transfers, budgets, bills, automatic
tracking, goals, notes, the trading journal, account deletion. **Not yet:**
statement import, bill scanning, rules, working offline.

## Google sign-in

Google refuses to run inside an app, so it happens in the phone's browser, which
then opens `nestedflow://signed-in?code=…`. Another app could catch that link, so
the code only works with a secret that never left the app
(`src/modules/identity/app-sign-in.ts`). The app hides the button until the server
has `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (`docs/DEPLOY-CLOUDFLARE.md`).

## Automatic tracking

`modules/payment-alerts` (Android only) reads notifications from the messages
app and payment apps, drops all but payments, and sends those to the account's
private address. No iPhone app can do this: Apple does not allow it.

Some phones block the install of apps that can read notifications when they do
not come from a store. `-PnoAlerts` builds one that cannot read them at all.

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
- `EXPO_PUBLIC_ORIGIN` points a build at another server.

## Tests

`.github/workflows/android.yml` builds the app and uses it on an Android
emulator (`test/phone.mjs`). The endpoints are covered by
`tests/integration/phone-app.test.ts`. `.github/workflows/ios.yml` builds the
iPhone app and checks that it opens on Apple's simulator, no more than that: a
real iPhone needs a paid Apple developer account.
