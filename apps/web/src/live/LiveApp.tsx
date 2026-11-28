import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  House,
  Menu,
  Mic,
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
  Tags,
  Wallet,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { type Locale } from '../../../../packages/shared/src/money';
import { useSaasLocale } from '../demo/locale';
import { Modal, Notice, displayMoney } from '../demo/components';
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
  value,
  type FinanceProps,
} from './Finance';
import { Smart, OfflineText } from './Smart';
import type { Workspace } from './types';
import { Home } from './Home';
import { Privacy } from './Privacy';
import './live.css';
import './customer.css';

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
  smart: Mic,
  categories: Tags,
  budgets: PieChart,
  reports: ChartNoAxesCombined,
  settings: Settings,
  myPlan: CreditCard,
  support: CircleHelp,
} satisfies Record<Tab, typeof Wallet>;
const mobileTabs = ['overview', 'reports', 'smart', 'transactions'] as const;
const moreTabs = tabs.filter(
  (tab) => !mobileTabs.some((mobile) => mobile === tab),
);
const tabTones: Record<Tab, string> = {
  overview: 'mint',
  wallets: 'teal',
  manual: 'mint',
  transactions: 'blue',
  smart: 'violet',
  categories: 'violet',
  budgets: 'amber',
  reports: 'blue',
  settings: 'teal',
  myPlan: 'mint',
  support: 'amber',
};
function Customer({
  session,
  c,
  locale,
  toggle,
}: {
  session: Session;
  toggle: () => void;
  c: Copy;
  locale: Locale;
}) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [tab, setTab] = useState<Tab>(() =>
    new URLSearchParams(location.search).get('screen') === 'myPlan'
      ? 'myPlan'
      : 'overview',
  );
  const [more, setMore] = useState(false);
  function navigate(next: Tab) {
    setTab(next);
    setMore(false);
    if (next !== tab) window.scrollTo(0, 0);
  }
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
        <p>
          <a href="/privacy">{c.b('privacy')}</a>
        </p>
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
      <header className="live-mobile-header">
        {tab === 'overview' ? (
          <a href="/" className="live-brand">
            <span className="brand-mark">
              <Leaf size={19} aria-hidden="true" />
            </span>
            TakaFlow
          </a>
        ) : (
          <div className="live-mobile-title">
            <button
              className="customer-icon-button"
              onClick={() => navigate('overview')}
              aria-label={c.l('backToHome')}
            >
              <ArrowLeft size={21} aria-hidden="true" />
            </button>
            <span>{label(tab)}</span>
          </div>
        )}
        <div className="live-mobile-actions">
          <button
            className="customer-language"
            onClick={toggle}
            lang={locale === 'en' ? 'bn' : 'en'}
          >
            {locale === 'en' ? 'বাংলা' : 'English'}
          </button>
          {tab === 'overview' && (
            <button
              className="customer-icon-button"
              onClick={() => navigate('support')}
              aria-label={c.t('support')}
            >
              <Bell size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      <nav className="live-nav" aria-label={c.b('navigation')}>
        {tabs.map((name) => {
          const Icon = tabIcons[name];
          return (
            <button
              key={name}
              data-tone={tabTones[name]}
              aria-current={tab === name ? 'page' : undefined}
              onClick={() => navigate(name)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label(name)}</span>
            </button>
          );
        })}
      </nav>
      <div className="live-content">
        {tab !== 'overview' && (
          <h1 className="live-customer-title">{label(tab)}</h1>
        )}
        {Boolean(failure) && (
          <Notice kind="error">
            {localError(failure, c)}{' '}
            <button onClick={() => setRetry((r) => r + 1)}>
              {c.l('refresh')}
            </button>
          </Notice>
        )}
        {tab === 'overview' ? (
          <Home
            w={w}
            c={c}
            locale={locale}
            openRecent={() =>
              navigate(
                w.wallets.some((wallet) => !wallet.archived)
                  ? 'transactions'
                  : 'wallets',
              )
            }
          />
        ) : (
          views[tab]()
        )}
      </div>
      <nav className="live-mobile-nav" aria-label={c.b('navigation')}>
        {mobileTabs.map((name) => {
          const Icon =
            name === 'overview'
              ? House
              : name === 'reports'
                ? ChartNoAxesCombined
                : name === 'transactions'
                  ? Wallet
                  : Mic;
          return (
            <button
              key={name}
              className={name === 'smart' ? 'live-mobile-mic' : undefined}
              aria-current={tab === name ? 'page' : undefined}
              onClick={() => navigate(name)}
            >
              <span className="live-mobile-nav-icon">
                <Icon size={name === 'smart' ? 25 : 20} aria-hidden="true" />
              </span>
              <span>
                {name === 'overview'
                  ? c.l('home')
                  : name === 'reports'
                    ? c.l('mobileReports')
                    : label(name)}
              </span>
            </button>
          );
        })}
        <button
          aria-haspopup="dialog"
          aria-expanded={more}
          aria-current={moreTabs.includes(tab) ? 'page' : undefined}
          onClick={() => setMore(true)}
        >
          <span className="live-mobile-nav-icon">
            <Menu size={20} aria-hidden="true" />
          </span>
          <span>{c.b('more')}</span>
        </button>
      </nav>
      {more && (
        <Modal title={c.b('more')} onClose={() => setMore(false)} t={c.t}>
          <div className="live-more-actions">
            {moreTabs.map((name) => {
              const Icon = tabIcons[name];
              return (
                <button
                  key={name}
                  aria-current={tab === name ? 'page' : undefined}
                  onClick={() => navigate(name)}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{label(name)}</span>
                </button>
              );
            })}
            <button className="danger" onClick={() => void auth?.signOut()}>
              <LogOut size={19} aria-hidden="true" />
              <span>{c.l('signOut')}</span>
            </button>
          </div>
        </Modal>
      )}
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
  const privacy = ['/privacy', '/privacy/'].includes(location.pathname);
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
            <button className="danger" onClick={() => void auth?.signOut()}>
              <LogOut size={16} />
              {c.l('signOut')}
            </button>
          )}
        </div>
      </header>
      <main id="live-main" tabIndex={-1}>
        {privacy ? (
          <Privacy c={c} locale={locale} />
        ) : (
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
                  toggle={toggle}
                  c={c}
                  locale={locale}
                />
              )
            }
          </AuthGate>
        )}
      </main>
    </div>
  );
}
