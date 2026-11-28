import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartNoAxesCombined,
  CircleHelp,
  CreditCard,
  Globe2,
  LayoutDashboard,
  Leaf,
  List,
  LogOut,
  PieChart,
  Plus,
  Settings,
  Sparkles,
  Tags,
  Wallet,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import {
  formatBusinessDate,
  type Locale,
} from '../../../../packages/shared/src/money';
import { useSaasLocale } from '../demo/locale';
import { Notice, displayMoney } from '../demo/components';
import { AuthGate } from './AuthGate';
import { LiveAdmin } from './LiveAdmin';
import { liveCopy, localError, type Copy } from './copy';
import { auth, request, openExternal, native } from './client';
import {
  Entry,
  Wallets,
  History,
  Planning,
  Reports,
  CatalogEditor,
  Form,
  Input,
  intentName,
  value,
  type FinanceProps,
} from './Finance';
import { Smart, OfflineText } from './Smart';
import type { Workspace } from './types';
import './live.css';

const tabs = [
  'overview',
  'wallets',
  'manual',
  'transactions',
  'smart',
  'categories',
  'budgets',
  'reports',
  'settings',
  'myPlan',
  'support',
] as const;
type Tab = (typeof tabs)[number];
const tabIcons = {
  overview: LayoutDashboard,
  wallets: Wallet,
  manual: Plus,
  transactions: List,
  smart: Sparkles,
  categories: Tags,
  budgets: PieChart,
  reports: ChartNoAxesCombined,
  settings: Settings,
  myPlan: CreditCard,
  support: CircleHelp,
} satisfies Record<Tab, typeof Wallet>;
function Customer({
  session,
  c,
  locale,
}: {
  session: Session;
  c: Copy;
  locale: Locale;
}) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [tab, setTab] = useState<Tab>(() =>
    new URLSearchParams(location.search).get('screen') === 'myPlan'
      ? 'myPlan'
      : 'overview',
  );
  const [failure, setFailure] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const token = session.access_token;
  useEffect(() => {
    let active = true;
    void request<Workspace>(token, '/api/v1/workspace').then(
      (w) => {
        if (active) {
          setWorkspace(w);
          setFailure(null);
        }
      },
      (e) => {
        if (active) setFailure(e);
      },
    );
    return () => {
      active = false;
    };
  }, [token, retry]);
  const send = async (url: string, data: unknown, key?: string) => {
    const result = await request(token, url, data, key);
    // A failed refresh must never turn a committed command into a reported write failure.
    try {
      setWorkspace(await request(token, '/api/v1/workspace'));
      setFailure(null);
    } catch (e) {
      setFailure(e);
    }
    return result;
  };
  const label = (name: Tab) =>
    name === 'support' ? c.t('support') : c.b(name);
  if (!workspace)
    return failure ? (
      <>
        <Notice kind="error">{localError(failure, c)}</Notice>
        <button onClick={() => setRetry((r) => r + 1)}>{c.l('retry')}</button>
        {!navigator.onLine && <OfflineText c={c} user={session.user.id} />}
      </>
    ) : (
      <p role="status">{c.b('loading')}</p>
    );
  const w = workspace;
  const p: FinanceProps = { w, c, locale, token, send, user: session.user.id };
  const views: Record<Exclude<Tab, 'overview'>, () => React.ReactNode> = {
    wallets: () => <Wallets {...p} />,
    manual: () => <Entry {...p} />,
    transactions: () => <History {...p} />,
    smart: () => <Smart {...p} />,
    categories: () => <CatalogEditor {...p} />,
    budgets: () => <Planning {...p} />,
    reports: () => <Reports {...p} />,
    settings: () => (
      <>
        <Form
          c={c}
          submit={(f) =>
            send('/api/v1/workspace', {
              type: 'profile',
              name: value(f, 'name'),
              locale,
            })
          }
        >
          <Input
            name="name"
            label={c.l('name')}
            value={w.profile.display_name}
          />
          <p>{w.profile.contact_email} · BDT · Asia/Dhaka</p>
        </Form>
        {w.profile.deletion_requested_at ? (
          <Notice>{c.l('deletionPending')}</Notice>
        ) : (
          <Form
            c={c}
            button={c.l('requestDeletion')}
            submit={() =>
              send('/api/v1/workspace', {
                type: 'deletionRequest',
                confirm: true,
              })
            }
          >
            <label className="check-row">
              <input required type="checkbox" />
              {c.l('deletionConfirm')}
            </label>
          </Form>
        )}
      </>
    ),
    myPlan: () => <Access token={token} c={c} locale={locale} />,
    support: () => (
      <>
        <Form
          c={c}
          submit={(f) =>
            send('/api/v1/workspace', {
              type: 'support',
              name: value(f, 'name'),
              message: value(f, 'message'),
            })
          }
        >
          <Input name="name" label={c.t('issue')} />
          <label>
            {c.l('message')}
            <textarea name="message" required maxLength={1000} />
          </label>
        </Form>
        {w.cases.map((item) => (
          <p key={item.id}>
            {item.subject} · {c.t(item.resolved ? 'resolved' : 'open')}
          </p>
        ))}
      </>
    ),
  };
  return (
    <div className="live-workspace">
      <nav className="live-nav" aria-label={c.b('navigation')}>
        {tabs.map((name) => {
          const Icon = tabIcons[name];
          return (
            <button
              key={name}
              aria-current={tab === name ? 'page' : undefined}
              onClick={() => setTab(name)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label(name)}</span>
            </button>
          );
        })}
      </nav>
      <div className="live-content">
        <h1>{label(tab)}</h1>
        {Boolean(failure) && (
          <Notice kind="error">
            {localError(failure, c)}{' '}
            <button onClick={() => setRetry((r) => r + 1)}>
              {c.l('refresh')}
            </button>
          </Notice>
        )}
        {tab === 'overview' ? (
          <>
            <div className="live-welcome">
              <div>
                <h2>{w.profile.display_name || w.profile.contact_email}</h2>
                <p>{c.b('subtitle')}</p>
              </div>
              <button
                className="primary"
                onClick={() => setTab(w.wallets.length ? 'manual' : 'wallets')}
              >
                {w.wallets.length ? c.b('manual') : c.t('createWallet')}
              </button>
            </div>
            <div className="stats live-stats">
              <article className="balance-card">
                <span className="live-metric-label">
                  <Wallet size={19} aria-hidden="true" />
                  {c.b('total')}
                </span>
                <strong>
                  {displayMoney(
                    w.wallets.reduce((n, x) => n + BigInt(x.balance), 0n),
                    locale,
                    w.decimals,
                  )}
                </strong>
              </article>
              {(['income', 'expense'] as const).map((k) => (
                <article className="stat-card" key={k}>
                  <span className="live-metric-label">
                    {k === 'income' ? (
                      <ArrowDownLeft size={19} aria-hidden="true" />
                    ) : (
                      <ArrowUpRight size={19} aria-hidden="true" />
                    )}
                    {c.t(k)}
                  </span>
                  <strong>
                    {displayMoney(w.monthly[k], locale, w.decimals)}
                  </strong>
                </article>
              ))}
            </div>
            <section className="panel live-recent">
              <div className="live-section-heading">
                <h2>{c.b('recent')}</h2>
                <button onClick={() => setTab('transactions')}>
                  {c.b('transactions')}
                </button>
              </div>
              {w.transactions.length ? (
                <ul className="live-recent-list">
                  {w.transactions.slice(0, 5).map((x) => (
                    <li key={x.id}>
                      <div>
                        <strong>{x.note || intentName(c, x.intent)}</strong>
                        <small>{formatBusinessDate(x.date, locale)}</small>
                      </div>
                      <strong>
                        {displayMoney(x.amount, locale, w.decimals)}
                      </strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="live-empty">{c.l('noRecords')}</p>
              )}
            </section>
          </>
        ) : (
          views[tab]()
        )}
      </div>
    </div>
  );
}
function Access({
  token,
  c,
  locale,
}: {
  token: string;
  c: Copy;
  locale: Locale;
}) {
  const [checkout, setCheckout] = useState<string | null>(null);
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());
  const [bills, setBills] = useState<
    { id: string; status: string; amount: string; created_at: string }[]
  >([]);
  const [expiry, setExpiry] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void request<{
      expires_at: string | null;
      checkout: boolean;
      price: string | null;
    }>(token, '/api/v1/access').then(
      (x) => {
        if (active) {
          setExpiry(x.expires_at);
          setCheckout(x.checkout ? x.price : null);
        }
      },
      () => {
        if (active) setFailed(true);
      },
    );
    void request<typeof bills>(token, '/api/v1/bills').then(
      (x) => {
        if (active) setBills(x);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [token]);
  return (
    <>
      <h2>{c.t(expiry ? 'pro' : 'free')}</h2>
      {expiry && (
        <p>
          {c.l('access')} ·{' '}
          {new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
            dateStyle: 'long',
            timeZone: 'Asia/Dhaka',
          }).format(new Date(expiry))}
        </p>
      )}
      {failed && <Notice kind="error">{c.l('unavailable')}</Notice>}
      <Notice>{c.t('limitsNote')}</Notice>
      <Form
        c={c}
        button={c.l('useCode')}
        submit={async (f) => {
          const result = await request<{ expires_at: string }>(
            token,
            '/api/v1/redeem',
            { code: value(f, 'code') },
          );
          setExpiry(result.expires_at);
          setFailed(false);
        }}
      >
        <Input name="code" label={c.l('code')} />
      </Form>
      {checkout && !native && (
        <Form
          c={c}
          button={c.l('checkout')}
          submit={async (f) => {
            const info = Object.fromEntries(
              ['name', 'phone', 'address', 'city'].map((k) => [k, value(f, k)]),
            );
            const result = await request<{ url?: string }>(
              token,
              '/api/v1/checkout',
              info,
              checkoutKey,
            );
            if (result.url) await openExternal(result.url);
            else setCheckoutKey(crypto.randomUUID());
          }}
        >
          <p>
            {displayMoney(checkout, locale)} · {c.l('renewal')}
          </p>
          <Input name="name" label={c.l('name')} />
          <Input name="phone" label={c.l('phone')} type="tel" />
          <Input name="address" label={c.l('billingAddress')} />
          <Input name="city" label={c.l('billingCity')} />
        </Form>
      )}
      <h3>{c.l('paymentHistory')}</h3>
      {bills.map((bill) => (
        <p key={bill.id}>
          {bill.created_at.slice(0, 10)} · {displayMoney(bill.amount, locale)} ·{' '}
          {bill.status === 'paid'
            ? c.t('paid')
            : bill.status === 'refunded'
              ? c.l('refunded')
              : c.l('pendingPayment')}
        </p>
      ))}
    </>
  );
}
export default function LiveApp() {
  const { locale, toggle } = useSaasLocale();
  const c = liveCopy(locale);
  const admin =
    location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const listener = auth?.onAuthStateChange((_event, session) =>
      setSignedIn(Boolean(session)),
    );
    return () => listener?.data.subscription.unsubscribe();
  }, []);
  return (
    <div className={signedIn ? 'live-root' : 'live-root live-anonymous'}>
      <a className="skip-link" href="#live-main">
        {c.b('skip')}
      </a>
      <header className="live-header">
        <a href={admin ? '/admin' : '/'} className="live-brand">
          <span className="brand-mark">
            <Leaf size={20} />
          </span>
          TakaFlow
        </a>
        <div className="header-actions">
          <button onClick={toggle} lang={locale === 'en' ? 'bn' : 'en'}>
            <Globe2 size={16} aria-hidden="true" />
            {locale === 'en' ? 'বাংলা' : 'English'}
          </button>
          {signedIn && (
            <button onClick={() => void auth?.signOut()}>
              <LogOut size={16} />
              {c.l('signOut')}
            </button>
          )}
        </div>
      </header>
      <main id="live-main" tabIndex={-1}>
        <AuthGate c={c} admin={admin}>
          {(session) =>
            admin ? (
              <LiveAdmin
                key={session.user.id}
                token={session.access_token}
                c={c}
                locale={locale}
              />
            ) : (
              <Customer
                key={session.user.id}
                session={session}
                c={c}
                locale={locale}
              />
            )
          }
        </AuthGate>
      </main>
    </div>
  );
}
