import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CaretRight,
  Moon,
  Sun,
  BookOpenText,
  ChartPieSlice,
  CheckCircle,
  CreditCard,
  GearSix,
  Globe,
  House,
  Microphone,
  PencilSimpleLine,
  Question,
  SignOut,
  SquaresFour,
  Tag,
  Target,
  Wallet,
} from '@phosphor-icons/react';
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
import { ProviderLogo } from './brand';
import type { Intent } from './Finance';
import { Privacy } from './Privacy';
import './live.css';
import './customer.css';
import './v3.css';
import './v4.css';
import './dark.css';
import { useTheme } from './theme';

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
  overview: House,
  wallets: Wallet,
  manual: PencilSimpleLine,
  transactions: BookOpenText,
  smart: Microphone,
  categories: Tag,
  budgets: Target,
  reports: ChartPieSlice,
  settings: GearSix,
  myPlan: CreditCard,
  support: Question,
} satisfies Record<Tab, typeof Wallet>;
const mobileTabs = [
  'overview',
  'transactions',
  'smart',
  'reports',
  'wallets',
] as const;
const moreTabs = tabs.filter(
  (tab) => !mobileTabs.some((mobile) => mobile === tab),
);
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
  const { theme, toggle: toggleTheme } = useTheme();
  const [entryStart, setEntryStart] = useState<Intent>('expense');
  const [voice, setVoice] = useState(0);
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  const [walletOpen, setWalletOpen] = useState<{ id: string; n: number }>();
  function navigate(next: Tab) {
    if (next !== 'wallets') setWalletOpen(undefined);
    setTab(next);
    setMore(false);
    if (next !== tab) window.scrollTo(0, 0);
  }
  function listen() {
    setVoice((v) => v + 1);
    navigate('smart');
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
    wallets: () => (
      <Wallets
        {...p}
        key={walletOpen ? `${walletOpen.id}-${walletOpen.n}` : 'all'}
        openId={walletOpen?.id}
      />
    ),
    manual: () => <Entry key={entryStart} {...p} start={entryStart} />,
    transactions: () => <History {...p} />,
    smart: () => (
      <Smart
        key={voice}
        {...p}
        autoStart={voice > 0}
        onClose={() => navigate('overview')}
        onSaved={(count) => {
          setToast(
            new Intl.NumberFormat(locale).format(count) +
              ' · ' +
              c.l('savedToLedger'),
          );
          navigate('overview');
        }}
      />
    ),
    categories: () => <CatalogEditor {...p} />,
    budgets: () => <Planning {...p} />,
    reports: () => <Reports {...p} />,
    settings: () => (
      <div className="tf-split">
        <div className="tf-split-main">
          <section className="tf-card tf-profile">
            <span className="tf-avatar tf-avatar-lg" aria-hidden="true">
              {initials || '৳'}
            </span>
            <div>
              <strong>{name}</strong>
              <small>{w.profile.contact_email}</small>
              <small>BDT · Asia/Dhaka</small>
            </div>
          </section>
          <h2 className="tf-h2">{c.l('account')}</h2>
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
          </Form>
          <h2 className="tf-h2">{c.l('walletsInSettings')}</h2>
          <p className="tf-muted">{c.l('walletsInSettingsHint')}</p>
          <ul className="tf-list tf-settings-wallets">
            {w.wallets.map((wallet) => (
              <li key={wallet.id}>
                <button
                  type="button"
                  className="tf-row"
                  onClick={() => {
                    navigate('wallets');
                    setWalletOpen((o) => ({
                      id: wallet.id,
                      n: (o?.n ?? 0) + 1,
                    }));
                  }}
                >
                  <ProviderLogo
                    provider={w.providers.find(
                      (x) => x.id === wallet.provider_id,
                    )}
                    size={38}
                  />
                  <span className="tf-row-text">
                    <strong>{wallet.name}</strong>
                    <small>
                      {displayMoney(wallet.balance, locale, w.decimals)}
                    </small>
                  </span>
                  <CaretRight size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="tf-row tf-row-add"
                onClick={() => navigate('wallets')}
              >
                <span className="tf-plus" aria-hidden="true">
                  +
                </span>
                <span className="tf-row-text">
                  <strong>{c.t('createWallet')}</strong>
                </span>
                <CaretRight size={18} aria-hidden="true" />
              </button>
            </li>
          </ul>
          <p className="tf-muted">
            <a href="/privacy">{c.b('privacy')}</a>
          </p>
        </div>
        <aside className="tf-split-side tf-danger-zone">
          <h2 className="tf-h2">{c.l('dangerZone')}</h2>
          {w.profile.deletion_requested_at ? (
            <Notice>{c.l('deletionPending')}</Notice>
          ) : (
            <Form
              c={c}
              tone="danger"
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
        </aside>
      </div>
    ),
    myPlan: () => <Access token={token} c={c} locale={locale} />,
    support: () => (
      <div className="tf-split">
        <div className="tf-split-main">
          <h2 className="tf-h2">{c.l('writeToUs')}</h2>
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
        </div>
        <aside className="tf-split-side">
          <h2 className="tf-h2">{c.l('yourCases')}</h2>
          {w.cases.length ? (
            <ul className="tf-list">
              {w.cases.map((item) => (
                <li key={item.id} className="tf-row">
                  <div className="tf-row-text">
                    <strong>{item.subject}</strong>
                  </div>
                  <span className="tf-badge" data-done={item.resolved}>
                    {c.t(item.resolved ? 'resolved' : 'open')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tf-empty">{c.l('noRecords')}</p>
          )}
        </aside>
      </div>
    ),
  };
  const name = w.profile.display_name.trim() || w.profile.contact_email;
  const initials = Array.from(name.trim())
    .filter((ch) => /\p{L}/u.test(ch))
    .slice(0, 1)
    .join('')
    .toUpperCase();
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const tabLabel = (name: Tab) =>
    name === 'overview'
      ? c.l('home')
      : name === 'transactions'
        ? c.l('ledger')
        : name === 'reports'
          ? c.l('mobileReports')
          : name === 'wallets'
            ? c.l('walletsShort')
            : name === 'smart'
              ? c.l('speak')
              : label(name);
  return (
    <div className="live-workspace tf-app" data-tab={tab}>
      <header className="live-mobile-header tf-top">
        {tab === 'overview' ? (
          <div className="tf-hello">
            <span className="tf-avatar" aria-hidden="true">
              {initials || '৳'}
            </span>
            <h1>
              <small>{c.l(greeting).replace(/,$/, '')}</small>
              {name}
            </h1>
          </div>
        ) : (
          <div className="live-mobile-title tf-title">
            <button
              className="tf-icon-button"
              onClick={() => navigate('overview')}
              aria-label={c.l('backToHome')}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <span>{tabLabel(tab)}</span>
          </div>
        )}
        <div className="live-mobile-actions tf-top-actions">
          <button
            className="tf-lang"
            onClick={toggle}
            lang={locale === 'en' ? 'bn' : 'en'}
          >
            {locale === 'en' ? 'বাংলা' : 'English'}
          </button>
          <button
            className="tf-icon-button tf-theme-button"
            onClick={toggleTheme}
            aria-label={c.l(theme === 'dark' ? 'lightMode' : 'darkMode')}
            title={c.l(theme === 'dark' ? 'lightMode' : 'darkMode')}
          >
            {theme === 'dark' ? (
              <Sun size={20} aria-hidden="true" />
            ) : (
              <Moon size={20} aria-hidden="true" />
            )}
          </button>
          <button
            className="tf-icon-button"
            onClick={() => navigate('support')}
            aria-label={c.t('support')}
          >
            <Bell size={20} aria-hidden="true" />
          </button>
          <button
            className="tf-icon-button tf-more-button"
            aria-haspopup="dialog"
            aria-expanded={more}
            onClick={() => setMore(true)}
            aria-label={c.b('more')}
          >
            <SquaresFour size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <nav className="live-nav tf-rail" aria-label={c.b('navigation')}>
        <a href="/" className="tf-brand">
          <span aria-hidden="true">৳</span>TakaFlow
        </a>
        {tabs.map((name) => {
          const Icon = tabIcons[name];
          return (
            <button
              key={name}
              aria-current={tab === name ? 'page' : undefined}
              onClick={() => (name === 'smart' ? listen() : navigate(name))}
            >
              <Icon
                size={20}
                weight={tab === name ? 'fill' : 'regular'}
                aria-hidden="true"
              />
              <span>{name === 'smart' ? label(name) : tabLabel(name)}</span>
            </button>
          );
        })}
        <button className="danger" onClick={() => void auth?.signOut()}>
          <SignOut size={20} aria-hidden="true" />
          <span>{c.l('signOut')}</span>
        </button>
      </nav>
      <div className="live-content tf-content">
        {tab !== 'overview' && tab !== 'smart' && (
          <h1 className="live-customer-title">{tabLabel(tab)}</h1>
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
          <>
            <button type="button" className="tf-ask" onClick={listen}>
              <span>
                {c.l('askPrompt')}
                <b>{c.l('askExample')}</b>
              </span>
              <i aria-hidden="true">
                <Microphone size={22} weight="fill" />
              </i>
            </button>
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
              openWallets={() => navigate('wallets')}
              openBudgets={() => navigate('budgets')}
              start={(intent) => {
                setEntryStart(intent === 'debts' ? 'lend' : intent);
                navigate('manual');
              }}
            />
          </>
        ) : (
          views[tab]()
        )}
      </div>
      {toast && (
        <div className="tf-toast" role="status">
          <CheckCircle size={26} weight="fill" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
      <nav className="live-mobile-nav tf-tabbar" aria-label={c.b('navigation')}>
        {mobileTabs.map((name) => {
          const Icon = tabIcons[name];
          const current = tab === name;
          return (
            <button
              key={name}
              className={name === 'smart' ? 'live-mobile-mic' : undefined}
              aria-current={current ? 'page' : undefined}
              onClick={() => (name === 'smart' ? listen() : navigate(name))}
            >
              <span className="live-mobile-nav-icon">
                <Icon
                  size={name === 'smart' ? 26 : 23}
                  weight={name === 'smart' || current ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
              </span>
              <span>{tabLabel(name)}</span>
            </button>
          );
        })}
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
                  <Icon size={20} aria-hidden="true" />
                  <span>{label(name)}</span>
                </button>
              );
            })}
            <button className="danger" onClick={() => void auth?.signOut()}>
              <SignOut size={20} aria-hidden="true" />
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
      <section className="tf-plan" data-pro={Boolean(expiry)}>
        <span className="tf-plan-badge">{c.t(expiry ? 'pro' : 'free')}</span>
        <h2>{expiry ? c.t('pro') : c.l('freePlan')}</h2>
        {expiry ? (
          <p>
            {c.l('access')} ·{' '}
            {new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
              dateStyle: 'long',
              timeZone: 'Asia/Dhaka',
            }).format(new Date(expiry))}
          </p>
        ) : (
          <p>{c.l('proBenefits')}</p>
        )}
        {checkout && (
          <strong className="tf-plan-price">
            {displayMoney(checkout, locale)}
            <small>{c.l('perMonth')}</small>
          </strong>
        )}
      </section>
      {failed && <Notice kind="error">{c.l('unavailable')}</Notice>}
      <Notice>{c.t('limitsNote')}</Notice>
      <div className="tf-split">
        <div className="tf-split-main">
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
                  ['name', 'phone', 'address', 'city'].map((k) => [
                    k,
                    value(f, k),
                  ]),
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
        </div>
      </div>
      <h2 className="tf-h2">{c.l('paymentHistory')}</h2>
      {bills.length ? (
        <ul className="tf-list">
          {bills.map((bill) => (
            <li key={bill.id} className="tf-row">
              <div className="tf-row-text">
                <strong>{displayMoney(bill.amount, locale)}</strong>
                <small>{bill.created_at.slice(0, 10)}</small>
              </div>
              <span className="tf-badge" data-done={bill.status === 'paid'}>
                {bill.status === 'paid'
                  ? c.t('paid')
                  : bill.status === 'refunded'
                    ? c.l('refunded')
                    : c.l('pendingPayment')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tf-empty">{c.l('noRecords')}</p>
      )}
    </>
  );
}
export default function LiveApp() {
  const { locale, toggle } = useSaasLocale();
  const { theme, toggle: toggleTheme } = useTheme();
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
          <span className="brand-mark tf-mark" aria-hidden="true">
            ৳
          </span>
          TakaFlow
        </a>
        <div className="header-actions">
          <button
            className="tf-theme-button"
            onClick={toggleTheme}
            aria-label={c.l(theme === 'dark' ? 'lightMode' : 'darkMode')}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>
          <button onClick={toggle} lang={locale === 'en' ? 'bn' : 'en'}>
            <Globe size={16} aria-hidden="true" />
            {locale === 'en' ? 'বাংলা' : 'English'}
          </button>
          {signedIn && (
            <button className="danger" onClick={() => void auth?.signOut()}>
              <SignOut size={16} />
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
