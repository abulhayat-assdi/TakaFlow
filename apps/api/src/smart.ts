import { MAX_PAISA, normalizeDigits } from '../../../packages/shared/src/money';

/** A reviewable draft line. Nothing here is posted without the user's confirmation. */
export type SmartItem = {
  note: string;
  amount: string;
  intent: string;
  /** Wallet hint: a provider code (bkash, nagad, rocket, upay) or a provider kind (cash, bank). */
  wallet?: string;
  /** Category hint in English, resolved against the user's own categories on the client. */
  topic?: string;
  /** Days before today, when the speaker said yesterday. */
  daysAgo?: number;
};

// Bengali has two encodings for য়, ড় and ঢ়; speech engines use either, so compare in NFC.
const nfc = (s: string) => s.normalize('NFC');
const re = (source: string, flags = 'iu') => new RegExp(nfc(source), flags);

const units: Record<string, number> = {};
const unitWords =
  'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আঠাশ উনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি উননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই';
nfc(unitWords)
  .split(' ')
  .forEach((w, n) => (units[w] = n));
const extra: Record<string, number> = {
  দু: 2,
  ছ: 6,
  ন: 9,
  এগার: 11,
  বার: 12,
  তের: 13,
  পনের: 15,
  ষোল: 16,
  সতের: 17,
  আঠার: 18,
  কুড়ি: 20,
  পচিশ: 25,
  দেড়: 1.5,
  আড়াই: 2.5,
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
for (const [w, n] of Object.entries(extra)) units[nfc(w)] = n;
/** Number words that are also ordinary words ("not", "times", "a"): counted only beside taka or a multiplier. */
const ambiguous = new Set(['নয়', 'ন', 'বার', 'ছ', 'দু', 'এক', 'one'].map(nfc));
const multipliers: Record<string, number> = {};
for (const [w, n] of Object.entries({
  শো: 100,
  শ: 100,
  শত: 100,
  hundred: 100,
  হাজার: 1000,
  thousand: 1000,
  k: 1000,
  লাখ: 100000,
  লক্ষ: 100000,
  lakh: 100000,
  কোটি: 10000000,
  crore: 10000000,
}))
  multipliers[nfc(w)] = n;
const currency = re('^(?:টাকা|টাকার|টাকায়|টাকাই|tk|taka|৳|bdt)$');
/** Speech engines often hear "taka" as the city: only right after a number. */
const heardAsTaka = re('^(?:dhaka|ঢাকা|ঢাকার|টাকে)$');
const caseEnding = re('(?:ে|য়|র|ও|ই|টা)$', 'u');
const punctuation = /[.,!?।"“”']+$/u;

type Num = { value: number; strong: boolean };

/** One word as a number: digits, a Bangla or English number word, or "আটশো" style hundreds. */
function word(raw: string): Num | null {
  const w = normalizeDigits(raw)
    .replace(/^৳/, '')
    .replace(punctuation, '')
    .toLowerCase();
  if (!w) return null;
  if (/^\d+(?:,\d{2,3})*(?:\.\d+)?$/.test(w))
    return { value: Number(w.replaceAll(',', '')), strong: true };
  const digitsWithUnit = re('^(\\d+(?:\\.\\d+)?)(k|হাজার|শো|শ)$').exec(w);
  if (digitsWithUnit)
    return {
      value: Number(digitsWithUnit[1]) * multipliers[digitsWithUnit[2]!]!,
      strong: true,
    };
  for (const candidate of [w, w.replace(caseEnding, '')]) {
    if (candidate in units)
      return { value: units[candidate]!, strong: !ambiguous.has(candidate) };
    const hundred = re('^(.+?)(শো|শ|শত)$', 'u').exec(candidate);
    if (hundred && hundred[1]! in units)
      return { value: units[hundred[1]!]! * 100, strong: true };
  }
  return null;
}

function multiplier(raw: string) {
  const w = raw.toLowerCase().replace(punctuation, '');
  return multipliers[w] ?? multipliers[w.replace(caseEnding, '')] ?? null;
}

const half = re('^সাড়ে$');
/** A number followed by one of these counts things ("২ কেজি", "৩টা"), not taka. */
const quantity = re(
  '^(?:কেজি|কেজির|গ্রাম|লিটার|টা|টি|খানা|পিস|জন|দিন|দিনের|মাস|মাসের|বছর|ঘণ্টা|ঘন্টা|মিনিট|তারিখ|তারিখে|নম্বর|kg|g|l|pcs|pieces|days?|months?|hours?|minutes?|people|persons?|times)$',
);
const quarterLess = re('^পৌনে$');
const takaSuffix = re('(?:টাকা|টাকায়|টাকার)$', 'u');

/** Finds the spoken or written amounts in a phrase, in taka, with their word positions. */
export function amountsIn(text: string) {
  const words = nfc(text).split(/\s+/).filter(Boolean);
  const found: { value: number; start: number; end: number; taka: boolean }[] =
    [];
  for (let i = 0; i < words.length; i++) {
    let total = 0;
    let current = 0;
    let used = 0;
    let strong = false;
    let fraction = 0;
    let j = i;
    for (; j < words.length; j++) {
      const w = words[j]!;
      if (half.test(w)) {
        fraction = 0.5;
        continue;
      }
      if (quarterLess.test(w)) {
        fraction = -0.25;
        continue;
      }
      const m = multiplier(w);
      if (m && (used || current)) {
        current = (current || 1) * m;
        if (m >= 1000) {
          total += current;
          current = 0;
        }
        strong = true;
        used++;
        continue;
      }
      const n = word(w);
      if (!n) break;
      current += n.value + fraction;
      fraction = 0;
      strong ||= n.strong;
      used++;
      if (punctuation.test(w)) {
        j++;
        break;
      }
    }
    if (!used) continue;
    const next = (words[j] ?? '').replace(punctuation, '');
    if (quantity.test(next) || /(?:টা|টি)$/u.test(words[j - 1]!)) {
      i = j;
      continue;
    }
    const unit = currency.test(next) || heardAsTaka.test(next);
    const taka =
      unit ||
      /^৳/.test(words[i]!) ||
      takaSuffix.test(words[j - 1]!.replace(punctuation, ''));
    const value = total + current;
    if (value > 0 && (strong || taka))
      found.push({
        value,
        start: i,
        end: unit ? j + 1 : j,
        taka,
      });
    i = j;
  }
  return { words, found };
}

const walletHints: [RegExp, string][] = [
  [re('বিকাশ|bkash'), 'bkash'],
  [re('রকেট|rocket'), 'rocket'],
  [re('উপায়|upay'), 'upay'],
  [re('নগদ\\s*(?:টাকা|টাকায়)|ক্যাশ|cash|হাতের টাকা|হাত থেকে|পকেট'), 'cash'],
  [re('নগদ|nagad'), 'nagad'],
  [re('ব্যাংক|ব্যাঙ্ক|bank|কার্ড|card'), 'bank'],
];
const topics: [RegExp, string][] = [
  [re('বাসা ভাড়া|ঘর ভাড়া|বাড়ি ভাড়া|rent'), 'rent'],
  [re('বেতন|স্যালারি|salary|বোনাস|bonus'), 'salary'],
  [
    re(
      'রিকশা|রিক্সা|বাস|সিএনজি|অটো|উবার|পাঠাও|ট্যাক্সি|ট্রেন|লঞ্চ|যাতায়াত|গাড়ি ভাড়া|rickshaw|bus|uber|taxi|transport|fare',
    ),
    'transport',
  ],
  [
    re(
      'বিদ্যুৎ|কারেন্ট|গ্যাস|পানির বিল|ইন্টারনেট|ওয়াইফাই|wifi|রিচার্জ|মোবাইল বিল|বিল|bill|recharge|electricity|internet',
    ),
    'bills',
  ],
  [re('ওষুধ|ঔষধ|ডাক্তার|হাসপাতাল|medicine|doctor|hospital|pharmacy'), 'health'],
  [re('বই|টিউশন|স্কুল|কলেজ|ভার্সিটি|tuition|school|book|course'), 'education'],
  [
    re('জামা|কাপড়|জুতা|শাড়ি|পাঞ্জাবি|কেনাকাটা|শপিং|shopping|clothes|shoes'),
    'shopping',
  ],
  [
    re(
      'নাস্তা|খাবার|খেলাম|লাঞ্চ|ডিনার|দুপুরের|চা|কফি|বিরিয়ানি|বাজার|চাল|ডাল|মাছ|মাংস|সবজি|ফল|breakfast|lunch|dinner|food|grocer|tea|coffee|snack',
    ),
    'food',
  ],
  [re('উপহার|গিফট|gift'), 'gift'],
];
const filler = re(
  '^(?:আমি|আমার|আমরা|আজ|আজকে|গতকাল|কাল|সকালে|দুপুরে|বিকেলে|সন্ধ্যায়|রাতে|আর|এবং|তারপর|দিয়ে|দিয়া|থেকে|খরচ|করলাম|করেছি|করছি|দিলাম|দিয়েছি|পেয়েছি|পেলাম|কিনলাম|কিনেছি|খেলাম|খেয়েছি|বাবদ|জন্য|হলো|হল|গেল|গেছে|লাগল|লাগলো|লেগেছে|i|spent|paid|on|for|and|then|today|yesterday|the|a|in|with|from)$',
);
const keepWallet = re('ভাড়া|বিল|bill');
const locative = re('^(.{2,}?)(?:য়|তে)$', 'u');
// "খাবারে", "লাঞ্চে": the -e case ending on a noun that ends in a consonant.
const eCase = re('^(.{2,}[ক-হড়ঢ়য়])ে$', 'u');

function clean(words: string[]) {
  return words
    .map((w) => w.replace(punctuation, ''))
    .filter(
      (w) =>
        w &&
        !filler.test(w) &&
        !currency.test(w) &&
        !(walletHints.some(([p]) => p.test(w)) && !keepWallet.test(w)),
    )
    .map((w) => w.replace(locative, '$1').replace(eCase, '$1'))
    .join(' ')
    .trim();
}

const splitter = re(
  '[;\\n।]+|,(?![\\d০-৯]{2,3}(?![\\d০-৯]))|\\s+(?:আর|এবং|তারপর|and|then|also)\\s+',
);
const leadingJoin = re('^(?:আর|এবং|and)\\s+');
const future = re('tomorrow|will |আগামী|আগামীকাল|করব|দেব|দিব|পাব|লাগবে');
const complex = re(
  'transfer|loan|borrow|lend|ধার|ঋণ|স্থানান্তর|পাঠিয়|পাঠালাম|ক্যাশ ইন|ক্যাশ আউট|cash in|cash out',
);
const income = re(
  'income|salary|earned|received|got paid|বেতন|আয়|পেয়েছি|পেলাম|বিক্রি|বিক্রয়|বোনাস',
);
const yesterday = re('গতকাল|yesterday');

/** Speech engines add no commas, so a phrase with several amounts is cut after each one. */
function byAmount(part: string) {
  const { words, found } = amountsIn(part);
  if (found.length < 2) return [part];
  const pieces: string[] = [];
  let from = 0;
  found.forEach((hit, n) => {
    const to = n === found.length - 1 ? words.length : hit.end;
    pieces.push(words.slice(from, to).join(' '));
    from = to;
  });
  return pieces;
}

export function parseSmart(raw: string): SmartItem[] {
  return nfc(raw)
    .trim()
    .split(splitter)
    .map((part) => (part ?? '').trim().replace(leadingJoin, ''))
    .filter(Boolean)
    .flatMap(byAmount)
    .map((part) => part.trim().replace(leadingJoin, ''))
    .filter(Boolean)
    .slice(0, 20)
    .map((part) => {
      const text = normalizeDigits(part);
      const later = future.test(text);
      const { words, found } = amountsIn(part);
      const chosen = found.find((x) => x.taka) ?? found[0];
      let amount = '';
      if (chosen && !later) {
        const paisa = BigInt(Math.round(chosen.value * 100));
        if (paisa > 0n && paisa <= MAX_PAISA) amount = paisa.toString();
      }
      const intent =
        complex.test(text) || later
          ? ''
          : income.test(text)
            ? 'income'
            : amount
              ? 'expense'
              : '';
      const wallet = walletHints.find(([p]) => p.test(text))?.[1];
      const rest =
        chosen && amount
          ? [...words.slice(0, chosen.start), ...words.slice(chosen.end)]
          : words;
      const topic = topics.find(([p]) => p.test(rest.join(' ')))?.[1];
      const note = (clean(rest) || part.trim()).slice(0, 1000);
      const item: SmartItem = { note, amount, intent };
      if (wallet) item.wallet = wallet;
      if (topic) item.topic = topic;
      if (yesterday.test(text)) item.daysAgo = 1;
      return item;
    });
}
