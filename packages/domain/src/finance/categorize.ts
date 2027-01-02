/**
 * Reading a bank's narration line the way a person would.
 *
 * Indian statements describe a payment as something like
 * "UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-412345678901-PAYMENT FROM PHONE": the
 * merchant is in there, between reference numbers, bank codes and the VPA.
 * `cleanNarration` pulls out the name, and `suggestCategory` guesses where
 * the money went from well-known merchants and words.
 *
 * Both are guesses, made in plain sight: the import shows every one and lets
 * the person change it before anything is saved. Pure, so the browser runs
 * them on the preview and tests pin them down.
 */

/* --------------------------------------------------------- narration --- */

const JUNK_WORD =
  /^(upi|imps|neft|rtgs|pos|ach|nach|ecs|dr|cr|to|by|from|mmt|p2a|p2m|trf|transfer|payment|pymt|pay|paid|sent|using|via|na|null|bil|inb|onl|vps|ipay|ref|txn|ib|mob|mb|upiintent|intent|collect|req|request|phone|ph|ybl|okaxis|oksbi|okhdfcbank|okicici|apl|ibl|axl|paytm upi)$/i;

const BANK_NAME =
  /^(state bank|sbi|hdfc( bank)?|icici( bank)?|axis( bank)?|kotak( mahindra)?( bank)?|yes bank|paytm payments bank|airtel payments bank|punjab national|pnb|bank of baroda|canara( bank)?|union bank|idfc( first)?( bank)?|indusind( bank)?|federal bank|au small finance|bank of india)( ltd| limited)?$/i;

/** A word that carries no name: a reference, a masked card, an IFSC, a VPA. */
function isJunkWord(word: string): boolean {
  return (
    JUNK_WORD.test(word) ||
    /^\d[\d.,]*$/.test(word) ||
    /^[a-z]{4}0[a-z0-9]{6}$/i.test(word) ||
    /^[\dx*]{6,}$/i.test(word) ||
    word.includes('@')
  );
}

function titleCase(text: string): string {
  // Only shouting is recased; "McDonald's" and "iPhone" are left alone.
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

/**
 * The name in a narration: "Swiggy" from the UPI line above, "Amazon Pay
 * India" from "POS 512345XXXXXX1234 AMAZON PAY INDIA". Anything that does not
 * look like a payment rail's line is returned as it was, tidied.
 */
export function cleanNarration(raw: string): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text === '') return text;

  if (
    /^(atm|atw|nwd|eaw|cwdr)\b|\b(atm (wdl|withdrawal|cash)|cash (wdl|withdrawal))\b/i.test(text)
  ) {
    return 'ATM cash withdrawal';
  }
  if (!/\b(upi|imps|neft|rtgs|pos|ach|nach|ecs|mmt|bil|inb|vps|ipay)\b/i.test(text)) {
    return titleCase(text).slice(0, 240);
  }

  const parts = text
    .split(/[/\-|:*]+/)
    .map((part) =>
      part
        .split(' ')
        .filter((w) => w !== '' && !isJunkWord(w))
        .join(' ')
        .trim(),
    )
    .filter((part) => part.length >= 2 && /[a-z]{2,}/i.test(part));

  const name = parts.find((part) => !JUNK_WORD.test(part) && !BANK_NAME.test(part));
  if (name) return titleCase(name).slice(0, 240);

  // Only a VPA to go on: "rahul.sharma99@okaxis" reads as "Rahul Sharma".
  const vpa = /([a-z][a-z0-9._-]*)@[a-z]+/i.exec(text)?.[1];
  // A till's code names nobody, and each is a different shop: "Shop 5678".
  if (vpa && /^(q\d{6}|paytmqr|paytm\.s|bharatpe|gpay-\d)/i.test(vpa))
    return `Shop ${vpa.slice(-4)}`;
  const fromVpa = vpa?.replace(/[\d._-]+/g, ' ').trim();
  if (fromVpa) return titleCase(fromVpa.toUpperCase()).slice(0, 240);

  return titleCase(text).slice(0, 240);
}

/**
 * One place, however the bank spelled it this time. Statements cut names
 * short, and not always at the same width ("Sunrise Beverag", "Sunrise
 * Beverage"), so the key is the name's first twelve letters and digits, and
 * two keys are the same place when one begins the other (see `samePlace`).
 * Choices the person makes for one payment are remembered, and applied, by
 * this key.
 */
export function merchantKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 12);
}

/** A shorter key only stands for a longer one when it is long enough to be a name. */
const MIN_PREFIX = 8;

/** Whether two merchant keys are one place: equal, or one a long-enough start of the other. */
export function samePlace(a: string, b: string): boolean {
  if (a === b) return a !== '';
  if (Math.min(a.length, b.length) < MIN_PREFIX) return false;
  return a.startsWith(b) || b.startsWith(a);
}

/**
 * Each key mapped to the one that stands for its place: the longest key
 * it begins. "ravimartsto" and "ravimartstor" both map to "ravimartstor".
 */
export function canonicalKeys(keys: Iterable<string>): Map<string, string> {
  const unique = [...new Set(keys)].filter(Boolean).sort((a, b) => b.length - a.length);
  const roots: string[] = [];
  const out = new Map<string, string>();
  for (const key of unique) {
    const root = roots.find((r) => samePlace(r, key));
    if (root) {
      out.set(key, root);
    } else {
      roots.push(key);
      out.set(key, key);
    }
  }
  return out;
}

/* ---------------------------------------------------------- category --- */

/**
 * Checked in order, first match wins, so the specific comes before the
 * general: Swiggy Instamart is groceries before Swiggy is food, Amazon Prime
 * a subscription before Amazon is shopping, JioMart and Jio-bp before Jio.
 */
const RULES: readonly (readonly [string, RegExp])[] = [
  ['Cash', /\b(atm|atw|nwd|eaw|cash wdl|cash withdrawal)\b/],
  // Zomato's app for films and events, and not a district's court or bank.
  [
    'Entertainment',
    /\bdistrict\b(?! (co ?op|court|central|collector|treasury|magistrate|hospital))/,
  ],
  [
    'Subscriptions',
    /\b(netflix|spotify|hotstar|disney|prime video|amazon prime|primevideo|youtube premium|youtubepremium|sonyliv|sony liv|zee5|jiocinema|jiohotstar|apple com bill|itunes|google play|icloud|openai|chatgpt|microsoft|office 365|adobe|linkedin|audible|gaana|wynk|crunchyroll|discord|canva|github|anthropic|claude ai|perplexity|truecaller|google one|jiosaavn|kuku ?fm)/,
  ],
  [
    'Groceries',
    /\b(bigbasket|bbnow|innovative retail|blinkit|blink commerce|grofers|zepto|kiranakart|licious|freshtohome|otipy|dunzo|flipkart minutes|instamart|dmart|avenue supermarts|jiomart|reliance fresh|reliance smart|smart bazaar|more retail|more supermarket|spencer|natures basket|ratnadeep|milkbasket|country delight|supermarket|hypermarket|grocer|kirana|provision|supermar|general store|departmental store|vegetable|veggies|fruits|dairy|super bazaar)|(?<!s)ma+rt\b|\b(milk|eggs?|atta|rice|curd|paneer)\b/,
  ],
  [
    'Fuel',
    /\b(petrol|diesel|fuel|hpcl|hindustan petroleum|bpcl|bharat petroleum|iocl|indian oil|indianoil|shell|nayara|jio bp|jiobp|filling station|fuel station|cng)/,
  ],
  [
    'Travel',
    /\b(makemytrip|goibibo|cleartrip|yatra|ixigo|easemytrip|indigo|interglobe|air india|airindia|akasa|spicejet|vistara|irctc|redbus|abhibus|oyo|airbnb|booking com|agoda|treebo|fabhotels|zostel)/,
  ],
  [
    'Food',
    /\b(swiggy|bundl tech|zomato|eternal l|eatsure|eatclub|magicpin|wow momo|theobroma|blue tokai|third wave|dominos|domino s|pizza|mcdonald|kfc|burger|starbucks|cafe|coffee|ccd|chaayos|haldiram|restaurant|dhaba|biryani|bakery|sweets|faasos|behrouz|box8|subway|dunkin|barbeque|bbq|food|kitchen|juice|rest(au|ur|ra)|hotel|bites|beverag|tiffin|canteen|bakers|tea stall|ice cream|icecream|dosa|idli|caterer|eatery|chicken|mutton)|\b(dine|eats|mess|meals|grill|cafeteria|chai|tea|lunch|dinner|breakfast|snacks?|samosa|maggi|momos?|mandi)\b/,
  ],
  [
    'Transport',
    /\b(uber|ola|olacabs|ani technologies|rapido|roppen|yulu|chalo|zoomcar|namma yatri|nammayatri|blusmart|metro|fastag|toll|parking|bmtc|best bus|ksrtc|auto rickshaw|apsrtc|tsrtc|msrtc|gsrtc|upsrtc|rsrtc|hrtc|kstdc|srtc|transports?|travels|bus|cabs?|taxi|train|auto(?! ?pay))\b|\btranspor/,
  ],
  [
    'Books',
    /\b(crossword|sapna book|kindle|books?|bookstore|higginbotham|bookswagon|starmark|oxford bookstore)\b/,
  ],
  [
    'Shopping',
    /\b(amazon|amzn|flipkart|myntra|ajio|meesho|fashnear|bewakoof|souled store|snitch|purplle|urbanic|nykaa|tata cliq|tatacliq|croma|reliance digital|decathlon|ikea|lifestyle|pantaloons|westside|zara|max fashion|lenskart|firstcry|snapdeal|shoppers stop|trends|uniqlo|apple store|vijay sales)/,
  ],
  [
    'Bills',
    /\b(electricity|bescom|msedcl|mahadiscom|tneb|tangedco|tata power|adani electricity|bses|cesc|water bill|indane|hp gas|bharat gas|gas bill|airtel|jio|vodafone|vi|bsnl|act fibernet|broadband|recharge|dth|tata play|tatasky|dish tv|postpaid|prepaid|billdesk|bill pay|billpay)\b/,
  ],
  [
    'Bank charges',
    /\b(charges|chrg|chgs|chg|charge for|gst charge|program fee|processing fee|late fee|membership fee|card fee|sms alert|annual fee|amc|gst on|penalty|min bal|non maintenance)\b/,
  ],
  ['Rent', /\b(rent|nobroker|nestaway|housing com|maintenance|society)\b/],
  [
    'Health',
    /\b(apollo|pharma|pharmacy|medic|chemist|1mg|pharmeasy|netmeds|medplus|practo|hospita|clinic|diagnostic|thyrocare|lal path|dental|cult fit|cultfit|gym|fitness|medicine|drug|nursing home|optical|ayurved|homeo)|\b(med|meds)\b/,
  ],
  [
    'Entertainment',
    /\b(bookmyshow|bigtree entertainment|book my show|pvr|inox|cinepolis|cinema|cineplex|multiplex|theatre|theater|paytm insider|steam|playstation|xbox|gaming|e sports|esports|bowling|amusement|wonderla|concert)/,
  ],
  [
    'Education',
    /\b(udemy|coursera|unacademy|byju|vedantu|upgrad|simplilearn|school|college|university|tuition|exam fee|academy|instit|coaching|polytechnic)|\bclasses\b/,
  ],
  [
    'Insurance',
    /\b(lic|insurance|policybazaar|hdfc life|icici pru|max life|star health|acko|digit)\b/,
  ],
  [
    'Investments',
    /\b(zerodha|groww|nextbillion|upstox|indmoney|smallcase|kuvera|et money|paytm money|angel one|mutual fund|mutualfund|sip|nps|ppf|indian clearing corp|iccl|bse ltd|nse clearing)\b/,
  ],
  [
    'EMI & loans',
    /\b(emi|loan|lazypay|kreditbee|moneyview|bajaj finance|bajaj finserv|home credit)\b/,
  ],
];

/** Every name `suggestCategory` can return, in the order the rules use. */
export const AUTO_CATEGORIES: readonly string[] = [
  ...new Set(RULES.map(([name]) => name)),
  'Local shops',
  // Never read off a name, which does not say who the person is: see `looksLikeFriend`.
  'Friends & family',
];

/**
 * The UPI ids that payment companies give to shops, on the code by the till.
 * The shop may well go by its owner's name, and an auto driver may have one.
 */
const SHOP_CODE =
  /\b(paytmqr|paytm\.s|bharatpe|q\d{6,}\b|gpay-\d{6}|vyapar\.|eazypay|ezetap|pinelabs|mswipe)|\.(rzp|payu)@|@(okbiz|fbpe)/i;

/** A payment that takes itself: a mandate with no better clue than that. */
const AUTOPAY = /\b(auto ?pay|upi mandate|e mandate|standing instruction)\b/;

/**
 * The category a payment probably belongs to, or null when nothing fits —
 * a UPI payment to a person is usually one of those, and is left for the
 * person to say. Only money going out is categorised.
 */
export function suggestCategory(narration: string, amountMinor: bigint): string | null {
  if (amountMinor >= 0n) return null;
  // The other side's bank is often named too ("... Airtel Payments Bank",
  // "priya@airtel") and is no clue to what was bought; the name before a
  // VPA's @ is.
  const text = ` ${narration
    .toLowerCase()
    .replace(/@[a-z0-9.]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')} `.replace(
    /\b(airtel|paytm|jio|fino|india post) payments? bank\b/g,
    ' ',
  );
  for (const [name, pattern] of RULES) {
    if (pattern.test(text)) return name;
  }
  if (AUTOPAY.test(text)) return 'Subscriptions';
  return SHOP_CODE.test(narration) ? 'Local shops' : null;
}

/**
 * Whether money has come from this place too. Shops and drivers are paid;
 * the people someone knows also pay them back.
 */
export function looksLikeFriend(key: string, paidMe: Iterable<string>): boolean {
  for (const other of paidMe) if (samePlace(key, other)) return true;
  return false;
}

/* ------------------------------------------------------------- brands --- */

/**
 * Names a brand is paid under, its company's own included: a bank line may
 * say "Blink Commerce" where the person remembers Blinkit. First match wins.
 * The colour is close to the one people know it by, so it is found at a glance.
 */
const BRANDS: readonly (readonly [string, RegExp, string])[] = [
  ['Swiggy Instamart', /\binstamart/, '#FC8019'],
  ['Swiggy', /\b(swiggy|bundl tech)/, '#FC8019'],
  ['District', /\bdistrict (by|movie|event|dining|app)|^ district $/, '#6B3DF5'],
  ['Zomato', /\b(zomato|eternal l)/, '#E23744'],
  ['Blinkit', /\b(blinkit|blink commerce|grofers)/, '#F8CB46'],
  ['Zepto', /\b(zepto|kiranakart)/, '#6C2BD9'],
  ['BigBasket', /\b(bigbasket|bbnow|innovative retail)/, '#84C225'],
  ['DMart', /\b(dmart|avenue supermarts)/, '#0B8F47'],
  ['JioMart', /\bjiomart/, '#0078AD'],
  ['Myntra', /\bmyntra/, '#FF3F6C'],
  ['Meesho', /\b(meesho|fashnear)/, '#9F2089'],
  ['Flipkart', /\bflipkart/, '#2874F0'],
  ['Amazon Prime', /\b(amazon prime|prime video|primevideo)/, '#00A8E1'],
  // Its Prime blue: its orange looks the same as Swiggy's in the wheel.
  ['Amazon', /\b(amazon|amzn)/, '#00A8E1'],
  ['Ajio', /\bajio/, '#2C4152'],
  ['Nykaa', /\bnykaa/, '#E80071'],
  ['BookMyShow', /\b(bookmyshow|book my show|bigtree entertainment)/, '#F84464'],
  ['PVR INOX', /\b(pvr|inox)\b/, '#FFC40C'],
  ['Netflix', /\bnetflix/, '#E50914'],
  ['Spotify', /\bspotify/, '#1DB954'],
  ['JioHotstar', /\b(jiohotstar|hotstar|jiocinema)/, '#1F3BB3'],
  ['YouTube Premium', /\byoutube ?premium/, '#FF0000'],
  ['Google Play', /\bgoogle ?play/, '#01875F'],
  ['Apple', /\b(apple com bill|itunes|icloud|apple store)/, '#555555'],
  ['Uber', /\buber/, '#000000'],
  ['Ola', /\b(ola|olacabs|ani technologies)\b/, '#CDDC39'],
  ['Rapido', /\b(rapido|roppen)/, '#F9C935'],
  ['Namma Yatri', /\bnamma ?yatri/, '#F5C518'],
  ['IRCTC', /\birctc/, '#213D77'],
  ['RedBus', /\bredbus/, '#D84E55'],
  ['MakeMyTrip', /\bmakemytrip/, '#008CFF'],
  ["Domino's", /\bdomino ?s/, '#006491'],
  ["McDonald's", /\bmc ?donald/, '#FFC72C'],
  ['KFC', /\bkfc\b/, '#E4002B'],
  ['Starbucks', /\bstarbucks/, '#00704A'],
  ['Airtel', /\bairtel/, '#E40000'],
  ['Jio', /\bjio\b/, '#0F3CC9'],
  ['Zerodha', /\bzerodha/, '#387ED1'],
  ['Groww', /\b(groww|nextbillion)/, '#00B386'],
];

const brandOf = (name: string) => {
  const text = ` ${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
  return BRANDS.find(([, pattern]) => pattern.test(text));
};

/** The colour the brand a payment names is known by, or undefined for a shop or a person. */
export const brandColour = (name: string): string | undefined => brandOf(name)?.[2];

/**
 * Each name payments were saved under, mapped to the one place it stands
 * for: the brand, or else the fullest spelling of the same name.
 */
export function placeNames(names: Iterable<string>): Map<string, string> {
  const all = [...names];
  const canonical = canonicalKeys(all.map(merchantKey));
  const fullest = new Map<string, string>();
  for (const name of all) {
    const key = canonical.get(merchantKey(name));
    if (key && name.length > (fullest.get(key)?.length ?? 0)) fullest.set(key, name);
  }
  return new Map(
    all.map((name) => {
      const brand = brandOf(name)?.[0];
      return [name, brand ?? fullest.get(canonical.get(merchantKey(name)) ?? '') ?? name];
    }),
  );
}
