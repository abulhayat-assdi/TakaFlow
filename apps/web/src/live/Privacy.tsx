import type { Locale } from '../../../../packages/shared/src/money';
import type { Copy } from './copy';

const sections = [
  {
    en: [
      'Account and financial records',
      'TakaFlow uses your email and profile name to provide your account. We store the wallet details, transactions, budgets and other records you enter. Your wallet records can include a mobile wallet number or the last four digits of a bank card.',
    ],
    bn: [
      'অ্যাকাউন্ট ও আর্থিক তথ্য',
      'আপনাকে অ্যাকাউন্ট সুবিধা দিতে TakaFlow আপনার ইমেইল ও প্রোফাইলের নাম ব্যবহার করে। আপনি যে ওয়ালেটের তথ্য, লেনদেন, বাজেট ও অন্যান্য রেকর্ড যোগ করেন সেগুলো সংরক্ষিত হয়। ওয়ালেটের তথ্যে মোবাইল ওয়ালেটের নম্বর বা ব্যাংক কার্ডের শেষ চার সংখ্যা থাকতে পারে।',
    ],
  },
  {
    en: [
      'Voice, AI and payments',
      'Voice entry uses speech recognition supplied by your browser or device. When you request AI assistance, the configured provider receives the transaction text or the monthly totals needed for the feature. Paid checkout, when available, is handled by SSLCOMMERZ.',
    ],
    bn: [
      'ভয়েস, এআই ও পেমেন্ট',
      'ভয়েস এন্ট্রিতে আপনার ব্রাউজার বা ডিভাইসের কথা শনাক্ত করার সুবিধা ব্যবহৃত হয়। এআই সহায়তা চাইলে ফিচারটির প্রয়োজন অনুযায়ী লেনদেনের লেখা বা মাসের মোট হিসাব নির্ধারিত সেবাদাতার কাছে পাঠানো হয়। পেইড চেকআউট চালু থাকলে SSLCOMMERZ পেমেন্ট পরিচালনা করে।',
    ],
  },
  {
    en: [
      'Access to your data',
      'Reports lets you download your ledger. You can request account deletion in Settings. Authorized operators can review account information for support. Sensitive financial inspection requires an authorized role and a recorded reason. Payment and security records may be retained for operational or legal purposes.',
    ],
    bn: [
      'তথ্য দেখার ও ব্যবস্থাপনার সুবিধা',
      'রিপোর্ট থেকে আপনার লেনদেনের হিসাব ডাউনলোড করতে পারবেন। সেটিংস থেকে অ্যাকাউন্ট মোছার অনুরোধ করা যায়। সহায়তার জন্য অনুমোদিত অপারেটর অ্যাকাউন্টের তথ্য দেখতে পারেন। সংবেদনশীল আর্থিক তথ্য দেখার জন্য নির্ধারিত অনুমতি থাকতে হয় এবং কারণ রেকর্ড করা হয়। পরিচালনাগত বা আইনগত প্রয়োজনে পেমেন্ট ও নিরাপত্তার রেকর্ড সংরক্ষিত থাকতে পারে।',
    ],
  },
] as const;

export function Privacy({ c, locale }: { c: Copy; locale: Locale }) {
  const email = import.meta.env.VITE_SUPPORT_EMAIL;
  return (
    <article className="panel">
      <h1>{c.b('privacy')}</h1>
      {sections.map(({ en, bn }) => {
        const [title, body] = locale === 'bn' ? bn : en;
        return (
          <section key={en[0]}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        );
      })}
      {email && (
        <p>
          {c.t('support')}
          {' · '}
          <a href={'mailto:' + email}>{email}</a>
        </p>
      )}
      <a href="/">{c.l('home')}</a>
    </article>
  );
}
