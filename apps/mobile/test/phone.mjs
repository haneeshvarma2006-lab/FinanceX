/**
 * The app on a real Android system (an emulator in CI), used the way a person
 * uses it: words are found on the glass and touched with a finger. Needs the
 * end-to-end test server on port 3100, and two builds that talk to it:
 *
 *   node apps/mobile/test/phone.mjs <app.apk> <app without alerts.apk>
 */
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [app, withoutAlerts] = process.argv.slice(2);
const APP = 'dev.workers.skrally.nestedflow';
const LISTENER = `${APP}/${APP}.alerts.AlertListener`;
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
    'adb shell dumpsys notification --noredact | grep -E "NotificationRecord|android.text=|android.title=|AlertListener" | cut -c1-220 | head -30',
    `adb shell dumpsys jobscheduler ${APP} | grep -vE "^ *$" | cut -c1-200 | head -60`,
    'adb logcat -d -b crash | cut -c1-300 | head -20',
    'adb logcat -d -b main,system | grep -E "ReactNativeJS|has died|AlertSender|AlertListener|JobScheduler|Bugle|cleartext" | cut -c1-220 | tail -40',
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
    if (scroll && i % 3 === 2) shell('input', 'swipe', '540', '1500', '540', '900', '300');
    await pause(1200);
  }
  const visible = seen.flatMap((n) => n.words).filter(Boolean);
  throw new Error(`${words} is not on the screen: ${visible.join(' | ').slice(0, 700)}`);
}
const touch = ({ x, y }) => shell('input', 'tap', String(x), String(y));
const tap = async (words) => touch(await find(words));
/** The bar is drawn last, so its word is the last one on the glass. */
async function tab(name) {
  let hit;
  while (!hit) {
    await pause(600);
    hit = onScreen().findLast((n) => !n.field && n.words.some((w) => name.test(w)));
  }
  touch(hit);
}
async function type(label, text) {
  touch(await find(label, { field: true }));
  await pause(500);
  shell('input', 'text', text.replaceAll(' ', '%s'));
  await pause(300);
}
async function hideKeyboard() {
  if (!shell('dumpsys', 'input_method').includes('mInputShown=true')) return;
  shell('input', 'keyevent', 'BACK');
  await pause(800);
}

let step = 'start';
const say = (text) => process.stdout.write(`::notice title=Phone test::${text}\n`);
// Whatever hangs, say where.
setTimeout(() => {
  process.stdout.write(`::error title=Phone test, ${step}::Stopped after 12 minutes\n`);
  process.exit(1);
}, 720_000).unref();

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

  step = 'sign up';
  await tap(/^Create an account$/);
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

  step = 'add an account';
  await tap(/^Add an account$/);
  await type(/^Name$/, 'Test bank');
  await type(/^Money in it now$/, '10000');
  shot('04-add-account-typing');
  await tap(/^Add account$/);
  await find(/10,000\.00/);
  shot('05-today');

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

  step = 'turn on tracking';
  await tap(/^Auto tracking$/);
  await tap(/^Turn on$/);
  await find(/^Read payment messages/);
  shot('09-ask');
  await tap(/^continue$/i);
  await pause(3000);
  shot('10-settings');
  if (!/ResumedActivity.*com\.android\.settings/.test(shell('dumpsys', 'activity', 'activities'))) {
    throw new Error('Android’s notification access screen did not open');
  }
  shell('cmd', 'notification', 'allow_listener', LISTENER);
  open();
  await pause(1500);
  shell('input', 'swipe', '540', '900', '540', '2000', '200'); // Back up to the top.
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
  shell('cmd', 'notification', 'allow_listener', LISTENER);
  open();
  await tab(/^Finance$/);
  await find(/^Swiggy$/);
  shot('12-payment-arrived');
  if (onScreen().some((n) => n.words.some((w) => w.includes('999')))) {
    throw new Error('A one-time password was read as a payment');
  }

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
  await find(/^\+₹125\.00$/);
  shot('13-trading');

  step = 'set a goal that follows the bank account';
  await tab(/^Today$/);
  await find(/^Set a goal$/);
  shell('input', 'swipe', '540', '1500', '540', '900', '300'); // Clear of the tab bar.
  await pause(800);
  await tap(/^Set a goal$/);
  await type(/^What are you aiming for/, 'New phone');
  await type(/^Amount$/, '19259');
  await tap(/^Save goal$/);
  // 10,000 less the tea and the meal is half of it.
  await tap(/^New phone$/);
  await find(/^50%$/);
  shot('13b-goal');
  shell('input', 'keyevent', 'BACK');

  step = 'dark theme and sign out';
  shell('cmd', 'uimode', 'night', 'yes');
  await tab(/^Today$/);
  await find(/^Total balance$/);
  await pause(1500);
  shot('14-today-dark');
  await tab(/^More$/);
  await find(/^Phone Tester$/);
  shot('15-more-dark');
  shell('cmd', 'uimode', 'night', 'no');
  await tap(/^Sign out$/);
  await pause(1000);
  touch(await find(/^sign out$/i, { scroll: false }));
  await find(/^Sign in$/);
  say('Signed up, added money, a task and a trade, and a bank SMS became a payment.');

  step = 'open the build without notification access';
  adb('uninstall', APP);
  adb('install', withoutAlerts);
  open();
  await find(/^Create an account$/);
  shot('16-no-alerts');
  if (shell('dumpsys', 'package', APP).includes('BIND_NOTIFICATION_LISTENER_SERVICE')) {
    throw new Error('The build without alerts can still ask to read notifications');
  }
  say('The build without notification access opens too.');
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
