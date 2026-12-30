import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowsLeftRight,
  Bank,
  Basket,
  Bicycle,
  BowlFood,
  Briefcase,
  Coffee,
  DeviceMobile,
  Gift,
  GraduationCap,
  Handshake,
  House,
  Lightning,
  Money,
  Pill,
  ShoppingBag,
  Wallet,
  type Icon,
} from '@phosphor-icons/react';
import bkash from './assets/providers/bkash.png';
import nagad from './assets/providers/nagad.png';
import dbbl from './assets/providers/dbbl.png';
import type { Catalog } from './types';

/** Logos of the wallets people in Bangladesh use most, shown on their brand colour. */
const brandLogos: Record<string, { src: string; tone: string; scale: number }> =
  {
    bkash: { src: bkash, tone: 'bkash', scale: 0.62 },
    nagad: { src: nagad, tone: 'light', scale: 0.66 },
    dbbl: { src: dbbl, tone: 'light', scale: 0.74 },
    'dutch-bangla': { src: dbbl, tone: 'light', scale: 0.74 },
  };

export function ProviderLogo({
  provider,
  size = 44,
}: {
  provider?: Pick<Catalog, 'kind' | 'code' | 'logo'>;
  size?: number;
}) {
  const style = { width: size, height: size };
  const brand = provider ? brandLogos[provider.code] : undefined;
  if (provider?.logo)
    return (
      <span
        className="tf-logo"
        data-tone="light"
        style={style}
        aria-hidden="true"
      >
        <img
          src={'data:image/webp;base64,' + provider.logo}
          alt=""
          style={{ width: size * 0.72 }}
        />
      </span>
    );
  if (brand)
    return (
      <span
        className="tf-logo"
        data-tone={brand.tone}
        style={style}
        aria-hidden="true"
      >
        <img src={brand.src} alt="" style={{ width: size * brand.scale }} />
      </span>
    );
  const Glyph =
    provider?.kind === 'bank'
      ? Bank
      : provider?.kind === 'mobile'
        ? DeviceMobile
        : provider?.kind === 'cash'
          ? Money
          : Wallet;
  return (
    <span
      className="tf-logo"
      data-tone={provider?.kind ?? 'cash'}
      style={style}
      aria-hidden="true"
    >
      <Glyph size={size * 0.55} weight="duotone" />
    </span>
  );
}

type Topic = { icon: Icon; tone: string };
// Short words such as চা ("tea") also sit inside longer ones (কাঁচাবাজার, রিচার্জ), so they need edges.
const edge = (words: string) =>
  new RegExp(`(?:^|[\\s,।])(?:${words})(?=$|[\\s,।]|[েরওয])`, 'iu');
const topics: [RegExp, Topic][] = [
  [/বাজার|সবজি|মাছ|মাংস|grocer|market/iu, { icon: Basket, tone: 'food' }],
  [/রিচার্জ|recharge/iu, { icon: DeviceMobile, tone: 'misc' }],
  [/নাস্তা|কফি|breakfast|coffee|snack/iu, { icon: Coffee, tone: 'food' }],
  [edge('চা|tea'), { icon: Coffee, tone: 'food' }],
  [
    /খাবার|খাওয়া|লাঞ্চ|ডিনার|বিরিয়ানি|food|lunch|dinner|meal/iu,
    { icon: BowlFood, tone: 'food' },
  ],
  [edge('চাল|ডাল'), { icon: Basket, tone: 'food' }],
  [/বাসা ভাড়া|ঘর ভাড়া|বাড়ি ভাড়া|rent/iu, { icon: House, tone: 'home' }],
  [
    /রিকশা|রিক্সা|সিএনজি|উবার|পাঠাও|যাতায়াত|ভাড়া|rickshaw|uber|taxi|transport|fare/iu,
    { icon: Bicycle, tone: 'move' },
  ],
  [edge('বাস|bus'), { icon: Bicycle, tone: 'move' }],
  [/মোবাইল|mobile/iu, { icon: DeviceMobile, tone: 'misc' }],
  [
    /বিল|বিদ্যুৎ|গ্যাস|পানি|ইন্টারনেট|bill|electric|utilit|internet/iu,
    { icon: Lightning, tone: 'bill' },
  ],
  [
    /ওষুধ|ঔষধ|ডাক্তার|স্বাস্থ্য|medicine|doctor|health/iu,
    { icon: Pill, tone: 'health' },
  ],
  [
    /পড়াশোনা|টিউশন|স্কুল|education|tuition|school|book/iu,
    { icon: GraduationCap, tone: 'misc' },
  ],
  [edge('বই'), { icon: GraduationCap, tone: 'misc' }],
  [
    /জামা|কাপড়|কেনাকাটা|শপিং|shopping|clothes/iu,
    { icon: ShoppingBag, tone: 'shop' },
  ],
  [/উপহার|গিফট|gift/iu, { icon: Gift, tone: 'shop' }],
  [/বেতন|স্যালারি|salary|bonus|বোনাস/iu, { icon: Briefcase, tone: 'pay' }],
];

/** Picks a quiet icon for a ledger line from its words, falling back to its kind. */
export function topicFor(text: string, intent: string): Topic {
  const hit = topics.find(([pattern]) =>
    pattern.test(text.normalize('NFC')),
  )?.[1];
  if (hit) return hit;
  if (intent === 'income' || intent === 'loan_repayment_in')
    return { icon: ArrowDownLeft, tone: 'pay' };
  if (intent.includes('transfer'))
    return { icon: ArrowsLeftRight, tone: 'misc' };
  if (intent.includes('loan')) return { icon: Handshake, tone: 'misc' };
  return { icon: ArrowUpRight, tone: 'misc' };
}

export function TopicIcon({
  text,
  intent,
  size = 42,
}: {
  text: string;
  intent: string;
  size?: number;
}) {
  const { icon: Glyph, tone } = topicFor(text, intent);
  return (
    <span
      className="tf-topic"
      data-tone={tone}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Glyph size={Math.round(size * 0.52)} weight="duotone" />
    </span>
  );
}

/** Names a category is likely to carry for each spoken topic, in either language. */
export const topicNames: Record<string, string[]> = {
  food: ['food', 'খাবার', 'grocer', 'বাজার'],
  transport: ['transport', 'যাতায়াত'],
  bills: ['bill', 'বিল', 'utilit'],
  health: ['health', 'স্বাস্থ্য', 'medic', 'ওষুধ'],
  salary: ['salary', 'বেতন'],
  rent: ['rent', 'ভাড়া'],
  shopping: ['shopping', 'কেনাকাটা'],
  education: ['education', 'পড়াশোনা', 'শিক্ষা'],
  gift: ['gift', 'উপহার'],
};
