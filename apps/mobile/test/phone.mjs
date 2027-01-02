/**
 * The app on a real Android system (an emulator in CI), used the way a person
 * uses it: words are found on the glass and touched with a finger. Needs the
 * end-to-end test server on port 3100, and two builds that talk to it:
 *
 *   node apps/mobile/test/phone.mjs <app.apk> <app without alerts.apk>
 */
import { execFileSync, execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const [app, withoutAlerts] = process.argv.slice(2);
const APP = 'dev.pages.nestedflow';
/** Where the app's own Java and Kotlin live: it kept its first name. */
const CODE = 'dev.workers.skrally.nestedflow';
const SHOTS = '/tmp/shots';
mkdirSync(SHOTS, { recursive: true });
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', timeout: 60_000 }).trim();
const shell = (...args) => adb('shell', ...args);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const shot = (name) =>
  writeFileSync(
    `${SHOTS}/${name}.png`,
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26, timeout: 30_000 }),
  );
const open = () => shell('am', 'start', '-W', '-n', `${APP}/.MainActivity`);

/** What the phone and the server say happened, for when a step fails. */
function look() {
  return [
    'grep -E "POST|DELETE|rror" /tmp/server.log | tail -12',
    'adb shell cmd role get-role-holders android.app.role.SMS',
    'adb shell content query --uri content://sms/inbox --projection address:body',
    `adb shell dumpsys package ${APP} | grep -E "PaymentListener"`,
    'adb shell settings get secure enabled_notification_listeners',
    'adb shell dumpsys notification --noredact | grep -E "NotificationRecord|android.title|android.text" | cut -c1-200 | head -30',
    `adb shell dumpsys jobscheduler ${APP} | grep -vE "^ *$" | cut -c1-200 | head -60`,
    'adb logcat -d -b crash | cut -c1-300 | grep -v " r[0-9a-z]* " | head -70',
    'adb logcat -d -b main,system | grep -E "ReactNativeJS|has died|AlertSender|PaymentListener|ShareActivity|JobScheduler|Bugle|cleartext" | cut -c1-220 | tail -40',
  ]
    .map((command) => {
      try {
        return `$ ${command}\n${execSync(command, { encoding: 'utf8', timeout: 30_000 })}`;
      } catch (failed) {
        return failed.message.slice(0, 200);
      }
    })
    .join('\n');
}

function onScreen() {
  try {
    shell('uiautomator', 'dump', '/sdcard/ui.xml');
    return [...shell('cat', '/sdcard/ui.xml').matchAll(/<node [^>]*>/g)].map(([node]) => {
      const read = (name) => new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? '';
      const [x1, y1, x2, y2] = read('bounds').match(/\d+/g).map(Number);
      const words = [read('text'), read('content-desc')].map((w) => w.replaceAll('&#10;', '\n'));
      return {
        words,
        field: read('class').endsWith('EditText'),
        x: (x1 + x2) >> 1,
        y: (y1 + y2) >> 1,
      };
    });
  } catch {
    return []; // The screen was still moving.
  }
}

/** Waits for words, scrolling down for them now and then. */
async function find(words, { field = false, scroll = true, tries = 14 } = {}) {
  let seen = [];
  for (let i = 0; i < tries; i += 1) {
    seen = onScreen();
    const hit = seen.find((n) => n.field === field && n.words.some((w) => words.test(w)));
    if (hit) return hit;
    if (scroll && seen.length && i % 3 === 2)
      shell('input', 'swipe', '540', '1500', '540', '900', '300');
    await pause(1200);
  }
  const visible = seen.flatMap((n) => n.words).filter(Boolean);
  throw new Error(`${words} is not on the screen: ${visible.join(' | ').slice(0, 700)}`);
}
const touch = ({ x, y }) => shell('input', 'tap', String(x), String(y));
async function tap(words) {
  let hit = await find(words);
  // The bar floats over the page, so a row behind it is moved clear first, as a person would.
  if (hit.y > 2050 && onScreen().some((n) => n.words.includes('Trading'))) {
    shell('input', 'swipe', '540', '1500', '540', '900', '300');
    await pause(800);
    hit = await find(words);
  }
  touch(hit);
}
/** The bar is drawn last, so its word is the last one on the glass. */
async function tab(name) {
  let hit;
  for (let i = 0; !hit; i += 1) {
    if (i === 60) throw new Error(`The bar with ${name} is not on the screen`);
    await pause(600);
    hit = onScreen().findLast((n) => !n.field && n.words.some((w) => name.test(w)));
  }
  touch(hit);
}
/** Pulls the page down twice, which reaches the top of any page here. */
const toTop = async () => {
  await pause(1500); // A pull does nothing while the page is still changing.
  for (let i = 0; i < 2; i += 1) shell('input', 'swipe', '540', '900', '540', '2000', '200');
};
async function type(label, text) {
  touch(await find(label, { field: true }));
  await pause(500);
  shell('input', 'text', text.replaceAll(' ', '%s'));
  await pause(300);
}
async function back() {
  shell('input', 'keyevent', 'BACK');
  await pause(1500); // Until the page before is still.
}
/** Puts a picture on the phone, and tells Android to list it, as it does for a download. */
function picture(name) {
  adb('push', `tests/fixtures/${name}`, `/sdcard/Pictures/${name}`);
  shell('touch', `/sdcard/Pictures/${name}`);
  const volume = ['--method', 'scan_volume', '--arg', 'external_primary'];
  shell('content', 'call', '--uri', 'content://media', ...volume);
}
/** What the messages app does when Nested Flow is picked in its share list. */
const share = (text) =>
  shell(
    `am start -W -a android.intent.action.SEND -t text/plain -n ${APP}/${CODE}.reader.ShareActivity --es android.intent.extra.TEXT '${text}'`,
  );
async function hideKeyboard() {
  if (!shell('dumpsys', 'input_method').includes('mInputShown=true')) return;
  shell('input', 'keyevent', 'BACK');
  await pause(800);
}
async function addFromPhoto() {
  await toTop();
  await tap(/^Add$/);
  // Back hides the keyboard only once it is up: any sooner, it closes the page.
  await find(/^Amount$/, { field: true });
  await pause(2000);
  await hideKeyboard();
  await tap(/^From a photo$/);
}

let step = 'start';
const say = (text) => process.stdout.write(`::notice title=Phone test::${text}\n`);
// Whatever hangs, say where.
setTimeout(() => {
  process.stdout.write(`::error title=Phone test, ${step}::Stopped after 24 minutes\n`);
  process.exit(1);
}, 1_440_000).unref();

try {
  step = 'install and open';
  adb('reverse', 'tcp:3100', 'tcp:3100');
  // A slow emulator's own apps hang now and then, and say so on top of this one.
  shell('settings', 'put', 'global', 'hide_error_dialogs', '1');
  adb('install', '-r', app);
  open();
  await find(/^Sign in$/);
  await pause(1500);
  shot('01-sign-in');

  step = 'ask before there is an account';
  await tap(/^Try it: can I buy it\?$/);
  await type(/^Amount$/, '2499');
  await type(/^Money you have$/, '30000');
  await hideKeyboard();
  await find(/^Yes, you can\.$/);
  shot('01b-try-it');
  await tap(/^Create a free account$/);

  step = 'sign up';
  await type(/^Name$/, 'Phone Tester');
  await type(/^Date of birth$/, '01442007');
  await find(/^That day does not exist/, { scroll: false });
  shell('input', 'keyevent', ...Array(10).fill('KEYCODE_DEL'));
  await type(/^Date of birth$/, '01011990');
  shot('02-sign-up-typing');
  // With the keyboard still open, as most people would.
  await tap(/^Continue$/);
  await type(/^Email$/, `phone-${Date.now()}@example.com`);
  await type(/^Password$/, 'a sufficiently long passphrase');
  await hideKeyboard();
  await tap(/^I accept the terms and privacy notice$/);
  await tap(/^Create account$/);
  await pause(1500);
  shot('02b-sign-up-sent');
  await find(/^Start with your money$/);
  shot('03-today-new');
  // It crashed the app once, and nothing here needs it: see api.ts.
  const loaded = shell('su', '0', 'cat', `/proc/${shell('pidof', APP).trim()}/maps`);
  if (!loaded.includes('/base.apk')) throw new Error('Could not see what the app has loaded');
  if (loaded.includes('TrichromeLibrary')) throw new Error("The app loaded all of Chrome's engine");

  step = 'add an account';
  await tap(/^Add an account$/);
  await type(/^Name$/, 'Test bank');
  await type(/^Money in it now$/, '10000');
  shot('04-add-account-typing');
  await tap(/^Add account$/);
  await find(/₹10,000$/);
  shot('05-today');

  step = 'lock the app with the phone’s own PIN';
  const pin = async () => {
    await pause(2500);
    shell('input', 'text', '1234');
    shell('input', 'keyevent', 'ENTER');
  };
  shell('locksettings', 'set-pin', '1234');
  await tab(/^More$/);
  await tap(/^App lock$/);
  await pin();
  await find(/^On$/);
  shell('am', 'force-stop', APP);
  open();
  await pause(2500);
  shot('15c-locked');
  if (onScreen().some((n) => n.words.some((w) => /₹/.test(w)))) {
    throw new Error('Money can be read while the app is locked');
  }
  await pin();
  await tab(/^Today$/);
  await find(/^Total balance$/);
  await tab(/^More$/);
  await tap(/^App lock$/);
  await pin();
  await find(/^Off$/);
  await tab(/^Today$/);
  shell('locksettings', 'clear', '--old', '1234');
  say('Locked the app with the phone’s PIN, and opened it again.');

  step = 'add and finish a task';
  await tab(/^Tasks$/);
  await tap(/^Add task$/);
  await type(/^New task$/, 'Pay rent');
  await tap(/^Today$/);
  await tap(/^Add task$/);
  await find(/^Pay rent$/);
  shot('06-tasks');
  await tap(/^Done: Pay rent$/);
  await find(/^Nothing to do$/);

  step = 'add a payment';
  await tab(/^Finance$/);
  await tap(/^Add$/);
  await type(/^Amount$/, '120.50');
  await type(/^Paid to$/, 'Tea stall');
  await hideKeyboard();
  shot('07-add-payment');
  await tap(/^Food/);
  await tap(/^Save$/);
  await find(/120\.50/);
  await find(/^Tea stall$/);
  shot('08-finance');

  step = 'type a payment, take it back, and put another right';
  await toTop();
  await type(/^Add a payment in a few words$/, 'chai 999');
  await hideKeyboard();
  await tap(/^Save it$/);
  await find(/^Chai, ₹999\. Saved in Test bank\.$/i);
  await tap(/^Undo$/);
  await pause(2000);
  if (onScreen().some((n) => n.words.some((w) => /999/.test(w)))) throw new Error('Undo did not');
  shot('08z-quick');
  await tap(/^Tea stall$/);
  await tap(/^Change name, amount or day$/);
  await type(/^Paid to$/, 's');
  await hideKeyboard();
  await tap(/^Save/);
  await find(/^Tea stalls$/);
  say('Typed "chai 999", took it back, and changed the name of a payment.');
  await back();

  step = 'move money between two accounts';
  await toTop();
  await tap(/^Add account$/);
  await tap(/^Cash$/);
  await type(/^Name$/, 'Wallet');
  await hideKeyboard();
  await tap(/^Add account$/);
  await tap(/^Add$/);
  await tap(/^Transfer$/);
  await type(/^Amount$/, '500');
  await hideKeyboard();
  shot('08a-transfer');
  await tap(/^Save$/);
  await find(/^-?₹500$/);

  step = 'set a limit and pay a bill';
  await toTop();
  await tap(/^Budgets$/);
  await tap(/^Set a limit$/);
  await type(/^Amount$/, '100');
  await hideKeyboard();
  await tap(/^Food$/);
  await tap(/^Save limit$/);
  await find(/^Over by ₹20\.50$/);
  shot('08b-budgets');
  await back();
  await tap(/^Bills$/);
  await tap(/^Add a bill$/);
  await type(/^Amount$/, '349');
  await type(/^What is it/, 'Phone plan');
  await hideKeyboard();
  await tap(/^Save bill$/);
  await tap(/^Phone plan$/);
  await find(/^Due today/);
  await tap(/^Mark as paid$/);
  await find(/^Due in \d+ days$/);
  shot('08c-bills');
  await back();

  step = 'turn on tracking';
  await tab(/^More$/);
  await tap(/^Auto tracking$/);
  await tap(/^Turn on$/);
  await find(/^First, tick an app$/);
  await tap(/^ok$/i);
  await toTop();
  await tap(/^Messages/);
  await tap(/^Turn on$/);
  await find(/^Save payments by itself/);
  shot('09-ask');
  await tap(/^continue$/i);
  // Android's own page: a switch, then its question.
  await tap(/^Allow notification access$/);
  await find(/^Allow$/, { scroll: false });
  shot('10-popup');
  touch(await find(/^Allow$/, { scroll: false }));
  await pause(1500);
  await back();
  await toTop();
  await find(/^On\. Make a small payment/, { scroll: false });
  shot('11-tracking-on');

  step = 'receive messages';
  adb('emu', 'sms', 'send', '5550001', '482913 is the OTP for Rs 999 spent on your card at AMAZON');
  await pause(3000);
  adb(
    'emu',
    'sms',
    'send',
    '5550002',
    'Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY Ref 612345678901',
  );
  await pause(12_000);
  console.log(`\nAfter the message:\n${look()}`);
  // Closed and opened again, as a person would later in the day: still signed in.
  shell('am', 'force-stop', APP);
  // There is no GPay here, so the shell stands in for it: it can show any notification.
  const kept = `/data/data/${APP}/shared_prefs/alerts.xml`;
  shell(`su 0 sed -i 's|<set name="apps">|&<string>com.android.shell</string>|' ${kept}`);
  open();
  await tab(/^Finance$/);
  await find(/^Swiggy$/);
  shot('12-payment-arrived');
  if (onScreen().some((n) => n.words.some((w) => w.includes('999')))) {
    throw new Error('A one-time password was read as a payment');
  }
  shell(`cmd notification post -t 'Meera paid you ₹20' pay 'Tap to view'`);
  await pause(12_000);
  console.log(`\nAfter the payment app:\n${look()}`);
  await toTop();
  await find(/^Meera$/);
  shot('12a-money-in');

  step = 'write down a trade';
  await tab(/^Trading$/);
  await tap(/^Add a trading account$/);
  await type(/^Name$/, 'Zerodha');
  await hideKeyboard();
  await tap(/^Add account$/);
  await tap(/^Add$/);
  await type(/^Name of the share or contract$/, 'TCS');
  await type(/^Quantity$/, '10');
  await type(/^Price each$/, '100');
  await hideKeyboard();
  await tap(/^Save trade$/);
  await tap(/^TCS$/);
  await type(/^Price each$/, '112.50');
  await hideKeyboard();
  await tap(/^Sell$/);
  await find(/^\+₹125$/);
  shot('13-trading');

  step = 'set a goal that follows the bank account';
  await tab(/^Today$/);
  await find(/^Set a goal$/);
  shell('input', 'swipe', '540', '1500', '540', '900', '300'); // Clear of the tab bar.
  await pause(800);
  await tap(/^Set a goal$/);
  await tap(/^An account/);
  await pause(1500); // The boxes below move when the way of counting changes.
  await type(/^What are you aiming for/, 'New phone');
  await hideKeyboard(); // It lies over the amount.
  await type(/^Amount$/, '17563');
  await tap(/^Save goal$/);
  // Half of it: 10,000 less the tea, the meal, the bill and the 500 in the wallet, and 20 from Meera.
  await tap(/^New phone$/);
  await find(/^50%$/);
  shot('13b-goal');
  await back();

  step = 'import a locked bank statement';
  adb('push', 'tests/fixtures/statements/savings-locked.pdf', '/sdcard/Download/statement.pdf');
  picture('bill.jpg');
  await tab(/^Finance$/);
  await toTop();
  await tap(/^Import a statement$/);
  await tap(/^Test bank$/);
  await tap(/^Choose a file$/);
  // Android's own file list, which opens on recent files or on Downloads.
  await tap(/^statement\.pdf$/);
  await type(/^Password of the PDF$/, '9');
  await tap(/^Open it$/);
  // In sight, and not above the top of the page where nobody looks.
  await find(/^Wrong password\./, { scroll: false });
  shot('13c-wrong');
  touch(await find(/^Password of the PDF$/, { field: true }));
  shell('input', 'keyevent', 'DEL');
  await type(/^Password of the PDF$/, 'SAMPLE123');
  await hideKeyboard();
  shot('13c-locked');
  await tap(/^Open it$/);
  await find(/^₹85,000$/);
  shot('13d-review');
  await tap(/^Save 7 payments$/);
  await find(/^7 payments saved$/);
  await tap(/^Done$/);

  step = 'scan a bill';
  await tab(/^Finance$/);
  await addFromPhoto();
  await tap(/^(Photo|Image|Media)\b.*\d/);
  await find(/^Read from the bill/, { scroll: false });
  shot('13e-scanned');
  await find(/^412\.00$/, { field: true });
  await find(/^Sharma Sweets$/, { field: true });
  await tap(/^Save$/);
  await find(/^Sharma Sweets$/);
  await pause(1000);
  if (shell('su', '0', 'ls', '-R', `/data/data/${APP}/cache`).match(/\.pdf|\.jpe?g/)) {
    throw new Error('A copy of the statement or the bill was left on the phone');
  }
  say('Read a locked PDF statement and a photo of a bill.');

  step = 'scan an invoice whose total is small print beside its tax rates';
  picture('invoice.jpg');
  await addFromPhoto();
  await tap(/^(Photo|Image|Media)\b.*\d/); // The newest is first.
  await find(/^Read from the bill/, { scroll: false });
  shot('13f-invoice');
  await find(/^135\.00$/, { field: true });
  await back();

  step = 'share a bank message to the app';
  share('Sent Rs.64.00 From HDFC Bank A/C *1234 To ZEPTO Ref 612345678999');
  await find(/^Read from the message/);
  shot('13g-shared');
  await find(/^64\.00$/, { field: true });
  await find(/^Zepto$/, { field: true });
  await tap(/^Save$/);
  await tab(/^Finance$/);
  await find(/^Zepto$/);
  // The same one again, with the app closed: it says so before a second copy is saved.
  shell('am', 'force-stop', APP);
  share('Sent Rs.64.00 From HDFC Bank A/C *1234 To ZEPTO Ref 612345678999');
  await find(/^You may have this one already: Zepto/);
  await back();
  say('Read an invoice, and a payment from a shared bank message.');

  step = 'sort, search and read a day';
  await tab(/^Finance$/);
  await toTop();
  await tap(/^Add$/);
  await type(/^Amount$/, '75');
  await type(/^Paid to$/, 'Asha');
  await hideKeyboard();
  await tap(/^Save$/);
  await find(/^Asha$/);
  await toTop();
  await tap(/^Sort your payments$/);
  await find(/names? left$|^Last name$/);
  for (let i = 0; i < 8 && !onScreen().some((n) => n.words.includes('Asha')); i += 1) {
    await tap(/^Skip$/);
    await pause(800);
  }
  await tap(/^Friends/);
  shot('13h-sort');
  await tap(/^Save 1 payment as Friends/);
  await pause(1500);
  await back();
  await tap(/^Search payments$/);
  await type(/^Search payments$/, 'asha');
  await hideKeyboard();
  await find(/^1 payment · ₹75 out$/);
  await find(/^Friends/);
  shot('13i-search');
  await back();
  await toTop();
  await tap(/^Detailed$/);
  await find(/^Tap a colour/);
  await find(/, \d+ payments?, .+₹/); // A name, how often and what for, where a category was.
  shot('13k-detailed');
  await tap(/^Spending by day/); // Android reads the chosen day out after the name.
  await find(/^\d+ [A-Z][a-z]+: ₹|^[A-Z][a-z]+ \d+: ₹|^(Today|Yesterday): ₹/, { scroll: false });
  shot('13j-day');
  say('Filed a name under a category, searched for it, and read one day of the month.');

  step = 'dark theme and sign out';
  shell('cmd', 'uimode', 'night', 'yes');
  await tab(/^Today$/);
  await toTop();
  await find(/^Total balance$/, { scroll: false });
  await pause(1500);
  shot('14-today-dark');

  step = 'put what is left on the home screen';
  await tap(/^Put this on your home screen$/);
  await pause(1500);
  shot('14b-widget-asked');
  await tap(/^Add (automatically|to home screen)$/i);
  await pause(1500);
  shell('input', 'keyevent', 'HOME');
  for (let i = 0; !onScreen().some((n) => n.words.includes('after your bills')); i += 1) {
    if (i === 6) throw new Error('Left today is not on the home screen');
    shell('input', 'swipe', '900', '1100', '150', '1100', '200');
    await pause(2000);
  }
  shot('14c-widget');
  say('Put "Left today" on the home screen, where it shows a figure.');
  open();
  await tab(/^More$/);
  await find(/^Phone Tester$/);
  shot('15-more-dark');
  shell('cmd', 'uimode', 'night', 'no');
  await tap(/^Notes$/);
  await tap(/^Write a note$/);
  await type(/^Note$/, 'Buy milk');
  await hideKeyboard();
  await tap(/^Save note$/);
  await find(/^Buy milk$/);
  shot('15a-notes');
  await back();
  await tap(/^Sign out$/);
  await pause(1000);
  touch(await find(/^sign out$/i, { scroll: false }));
  await find(/^Sign in$/);
  say('Signed up, added money, a task and a trade, and two notifications became payments.');

  step = 'sign in with Google';
  // Chrome's welcome pages would be in the way.
  shell('am', 'set-debug-app', '--persistent', 'com.android.chrome');
  shell('echo "_ --disable-fre --no-first-run" > /data/local/tmp/chrome-command-line');
  await tap(/^Continue with Google$/);
  // Google cannot be asked here, so the test writes what the website writes once Google said yes.
  const folder = '.wrangler/e2e/v3/d1/miniflare-D1DatabaseObject';
  const file = readdirSync(folder).find((f) => /^[0-9a-f]{64}\.sqlite$/.test(f));
  const db = new DatabaseSync(`${folder}/${file}`, { timeout: 5000 });
  const asked = db.prepare(`select redirect_to from oauth_states where redirect_to like 'app:%'`);
  let challenge;
  for (let i = 0; i < 30 && !challenge; i += 1) {
    await pause(1500);
    challenge = asked.get()?.redirect_to.slice(4);
  }
  shot('15b-google');
  if (!challenge) throw new Error('The browser did not open the sign-in page');
  const code = randomBytes(32).toString('base64url');
  db.prepare(
    `insert into oauth_states (state_hash, code_verifier, nonce, link_to_user_id, expires_at)
     select ?, ?, 'app', id, ? from users where display_name = 'Phone Tester' limit 1`,
  ).run(createHash('sha256').update(code).digest('hex'), challenge, Date.now() + 300_000);
  db.close();
  shell(
    'am',
    'start',
    '-W',
    '-a',
    'android.intent.action.VIEW',
    '-d',
    `'nestedflow://signed-in?code=${code}'`,
  );
  await tab(/^More$/);
  // The message shared before signing out must not open again for whoever signs in.
  await find(/^Phone Tester$/);
  say('Signed in by the link the browser comes back with.');

  step = 'open the build without message access';
  adb('uninstall', APP);
  adb('install', withoutAlerts);
  open();
  await find(/^Create an account$/);
  shot('16-no-alerts');
  if (shell('dumpsys', 'package', APP).includes('PaymentListener')) {
    throw new Error('The build without alerts can still ask to read messages');
  }
  say('The build without message access opens too.');
} catch (error) {
  try {
    shot('99-failed');
  } catch {
    // No screen to look at.
  }
  const log = look();
  console.log(log);
  process.stdout.write(
    `::error title=Phone test, ${step}::${`${error}\n${log.slice(0, 3000)}`.replaceAll('\n', '%0A')}\n`,
  );
  process.exitCode = 1;
}
process.exit();
