/**
 * The app on a real Android system (an emulator in CI): sign up, turn on
 * tracking, receive a bank SMS, see the payment. Needs the end-to-end test
 * server on port 3100 and the --test build.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { _android } from '@playwright/test';

const APP = 'dev.workers.skrally.nestedflow';
const SHOTS = 'android/build/shots';
mkdirSync(SHOTS, { recursive: true });
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' }).trim();
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (text) => process.stdout.write(`::notice title=Phone test::${text}\n`);

const [device] = await _android.devices();
// Playwright misjudges what is on a WebView's screen, so its own click() waits for ever.
const press = (locator) => locator.evaluate((element) => element.click());
const shot = (name) => device.screenshot({ path: `${SHOTS}/${name}.png` });
let step = 'start';

try {
  step = 'install and open';
  adb('reverse', 'tcp:3100', 'tcp:3100');
  adb('install', '-r', 'android/build/nested-flow-test.apk');
  adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  const page = await (await device.webView({ pkg: APP }, { timeout: 60_000 })).page();
  page.setDefaultTimeout(60_000);

  step = 'sign up';
  await page.goto('http://127.0.0.1:3100/sign-up');
  await page.getByLabel('Name').fill('Phone Tester');
  await page.getByLabel('Email').fill(`phone-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('a sufficiently long passphrase');
  await page.getByLabel('Date of birth').fill('1990-01-01');
  await press(page.getByLabel(/accept the terms/i));
  await press(page.getByRole('button', { name: /create account/i }));
  await page.waitForURL(/\/today$/);
  await pause(3000);
  await shot('1-today');
  // A finger on the glass, not a script: the page is where it looks to be.
  await device.tap({ text: 'Finance' });
  await page.waitForURL(/\/finance$/);
  await pause(1500);
  await shot('1-finance');

  step = 'turn on tracking';
  await page.goto('http://127.0.0.1:3100/finance/auto');
  await press(page.getByRole('button', { name: 'New account' }));
  await page.getByRole('dialog').getByLabel('Name').fill('Test bank');
  await press(page.getByRole('dialog').locator('button[type=submit]'));
  await press(page.getByRole('button', { name: /Turn on for Test bank/ }));
  await device.wait({ text: 'Read payment messages?' }, { timeout: 30_000 });
  await shot('2-ask');
  await device.tap({ text: /continue/i });
  await pause(4000);
  await shot('3-settings');
  const front = adb('shell', 'dumpsys', 'activity', 'activities');
  if (!/ResumedActivity.*com\.android\.settings/.test(front)) throw new Error('No settings screen');
  adb('shell', 'cmd', 'notification', 'allow_listener', `${APP}/${APP}.AlertListener`);
  adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await pause(3000);

  step = 'receive messages';
  adb('emu', 'sms', 'send', '5550001', '482913 is the OTP for Rs 999 spent on your card at AMAZON');
  await pause(3000);
  adb(
    'emu',
    'sms',
    'send',
    '5550002',
    'Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY On 23/12/26 Ref 612345678901',
  );

  step = 'see the payment';
  let list = '';
  for (let i = 0; i < 24 && !list.includes('Swiggy'); i += 1) {
    await pause(5000);
    await page.goto('http://127.0.0.1:3100/finance/transactions');
    list = await page.locator('main').innerText();
  }
  await pause(1500);
  await shot('4-payment');
  if (!list.includes('Swiggy') || !list.includes('250.00')) throw new Error('No payment arrived');
  if (list.includes('999')) throw new Error('A one-time password was read as a payment');

  step = 'turn off';
  await page.goto('http://127.0.0.1:3100/finance/auto');
  await press(page.getByRole('button', { name: /Turn off for Test bank/ }));
  await page.getByRole('button', { name: /Turn on for Test bank/ }).waitFor();
  say('Signed up, connected, and a bank SMS became a payment.');

  // The two builds people install, on the live site: they open and draw a page.
  for (const build of ['nested-flow', 'nested-flow-no-alerts']) {
    step = `open ${build} on the live site`;
    adb('uninstall', APP);
    adb('install', `android/build/${build}.apk`);
    adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
    await device.wait({ text: /sign in/i }, { timeout: 60_000 });
    await pause(2000);
    await shot(`5-${build}`);
    say(`${build}.apk opens the live site.`);
  }
} catch (error) {
  await shot('failed').catch(() => {});
  let log = '';
  try {
    log = adb('shell', 'dumpsys', 'notification', '--noredact')
      .split('\n')
      .filter((l) => /pkg=|android.text=|android.title=|AlertListener/.test(l))
      .slice(0, 25)
      .join('%0A');
    log +=
      '%0A' +
      adb('logcat', '-d', '-t', '300', 'AndroidRuntime:E', 'chromium:W', '*:S')
        .slice(-2500)
        .replaceAll('\n', '%0A');
  } catch {
    // The phone is gone: the error below says enough.
  }
  process.stdout.write(
    `::error title=Phone test, ${step}::${String(error).replaceAll('\n', '%0A').slice(0, 1500)}%0A${log}\n`,
  );
  process.exitCode = 1;
}
await device.close();
