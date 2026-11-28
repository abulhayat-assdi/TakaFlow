import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Wallet,
  LayoutDashboard,
  List,
  Mic,
  PieChart,
  Target,
  HandCoins,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  MoreHorizontal,
  Leaf,
  ChevronRight,
  Check,
  ShieldCheck,
  Keyboard,
  Bell,
} from 'lucide-react';
import en from '../../../packages/shared/src/i18n/en.json';
import bn from '../../../packages/shared/src/i18n/bn.json';
import {
  formatBusinessDate,
  type Locale,
} from '../../../packages/shared/src/money';

import { DemoProvider, useDemo } from './demo/DemoProvider';
import { AdminApp } from './admin/AdminApp';
import {
  CustomerCategories,
  TransactionComposer,
  WalletCreator,
  MyPlan,
} from './catalog/CustomerCatalog';
import { DEMO_USER_ID } from '../../../packages/shared/src/saas/model';
import { displayMoney, ProviderMark } from './demo/components';

type Key = keyof typeof en;
const navigation: { key: Key; icon: typeof Wallet }[] = [
  { key: 'overview', icon: LayoutDashboard },
  { key: 'transactions', icon: List },
  { key: 'wallets', icon: Wallet },
  { key: 'smart', icon: Mic },
  { key: 'budgets', icon: PieChart },
  { key: 'goals', icon: Target },
  { key: 'loans', icon: HandCoins },
  { key: 'reports', icon: ChartNoAxesCombined },
  { key: 'insights', icon: Sparkles },
  { key: 'settings', icon: Settings },
];
const extraScreens: Key[] = [
  'categories',
  'myPlan',
  'review',
  'manual',
  'detail',
  'transfer',
  'newWallet',
  'auth',
  'signup',
  'verification',
  'reset',
  'onboarding',
  'notifications',
  'queue',
  'loading',
  'noWallet',
  'empty',
  'permission',
  'ambiguous',
  'offline',
  'conflict',
  'session',
  'delete',
];
const walletData: { name: Key; amount: bigint }[] = [
  { name: 'cash', amount: 1250000n },
  { name: 'bkash', amount: 825000n },
  { name: 'nagad', amount: 600000n },
  { name: 'bank', amount: 2200000n },
];
const rows: { name: Key; category: Key; amount: bigint; wallet: Key }[] = [
  { name: 'breakfast', category: 'food', amount: -15000n, wallet: 'cash' },
  { name: 'rickshaw', category: 'transport', amount: -6000n, wallet: 'cash' },
  { name: 'groceries', category: 'food', amount: -89000n, wallet: 'cash' },
  { name: 'transport', category: 'transport', amount: -15000n, wallet: 'cash' },
  { name: 'salary', category: 'income', amount: 1000000n, wallet: 'bank' },
];
function App() {
  const { state: demo } = useDemo();
  const customerWallets = demo.wallets.filter(
    (w) => w.ownerId === DEMO_USER_ID,
  );
  const [locale, setLocale] = useState<Locale>(() => {
    try {
      return localStorage.getItem('takaflow.locale') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [screen, setScreen] = useState<Key>('overview');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'voice' | 'type'>('type');
  const t = (key: Key) => (locale === 'bn' ? bn : en)[key];
  const money = (value: bigint) =>
    displayMoney(value, locale, demo.settings.decimals);
  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem('takaflow.locale', locale);
    } catch {
      /* Locale still works without storage. */
    }
  }, [locale]);
  const toggle = () => setLocale(locale === 'en' ? 'bn' : 'en');
  const go = (key: Key) => {
    setScreen(key);
    window.scrollTo({ top: 0 });
  };
  const button = (key: Key, Icon: typeof Wallet) => (
    <button
      key={key}
      aria-label={t(key)}
      className={screen === key ? 'nav-item active' : 'nav-item'}
      onClick={() => go(key)}
      aria-current={screen === key ? 'page' : undefined}
    >
      <Icon size={20} />
      <span>{t(key)}</span>
    </button>
  );
  const title = (key: Key, detail?: Key) => (
    <div className="section-heading">
      <div>
        <h2>{t(key)}</h2>
        {detail && <p>{t(detail)}</p>}
      </div>
    </div>
  );
  const walletCards = () => (
    <div className="wallet-grid">
      {customerWallets.map((w) => (
        <article className="wallet-card" key={w.id}>
          <ProviderMark
            provider={demo.providers.find((p) => p.id === w.providerId)!}
          />
          <span>{w.name[locale]}</span>
          <strong>{money(BigInt(w.openingPaisa))}</strong>
        </article>
      ))}
    </div>
  );
  const transactionList = (all = false) => (
    <div className="transaction-list">
      {rows
        .filter((r) => t(r.name).toLowerCase().includes(search.toLowerCase()))
        .slice(0, all ? 5 : 3)
        .map((r, i) => (
          <button
            className="transaction-row"
            onClick={() => go('detail')}
            key={i}
          >
            <span
              className={`transaction-icon ${r.amount > 0n ? 'positive' : ''}`}
            >
              {r.amount > 0n ? (
                <ArrowDownLeft size={20} />
              ) : (
                <ArrowUpRight size={20} />
              )}
            </span>
            <span className="row-description">
              <strong>{t(r.name)}</strong>
              <small>
                {t(r.category)} · {t(r.wallet)}
              </small>
            </span>
            <strong className={r.amount > 0n ? 'income' : 'expense'}>
              {money(r.amount)}
            </strong>
          </button>
        ))}
      {!rows.some((r) =>
        t(r.name).toLowerCase().includes(search.toLowerCase()),
      ) && <p>{t('noResults')}</p>}
    </div>
  );
  const field = (key: Key, type = 'text') => (
    <label>
      {t(key)}
      <input
        type={type}
        autoComplete={
          key === 'email'
            ? 'email'
            : key === 'password'
              ? 'current-password'
              : 'off'
        }
      />
    </label>
  );
  const walletSelect = (key: Key = 'wallet', defaultValue = 'cash') => (
    <label>
      {t(key)}
      <select defaultValue={defaultValue}>
        {walletData.map((w) => (
          <option key={w.name} value={w.name}>
            {t(w.name)}
          </option>
        ))}
      </select>
    </label>
  );
  const disabledSave = () => (
    <>
      <p className="helper">{t('saveDisabled')}</p>
      <button className="primary" disabled>
        <ShieldCheck size={18} />
        {t('pending')}
      </button>
    </>
  );
  const chart = () => (
    <div className="spend-chart">
      <div className="donut" aria-hidden="true">
        <div>
          <small>{t('expense')}</small>
          <strong>{money(125000n)}</strong>
        </div>
      </div>
      <dl className="legend">
        <div>
          <dt>
            <span className="dot food" />
            {t('food')}
          </dt>
          <dd>{money(104000n)}</dd>
        </div>
        <div>
          <dt>
            <span className="dot transport" />
            {t('transport')}
          </dt>
          <dd>{money(21000n)}</dd>
        </div>
      </dl>
    </div>
  );
  function content() {
    if (screen === 'categories') return <CustomerCategories locale={locale} />;
    if (screen === 'manual') return <TransactionComposer locale={locale} />;
    if (screen === 'newWallet' || screen === 'onboarding')
      return <WalletCreator locale={locale} />;
    if (screen === 'myPlan') return <MyPlan locale={locale} />;

    if (screen === 'overview')
      return (
        <>
          <div className="welcome">
            <div>
              <span className="eyebrow">{t('brandLine')}</span>
              <h1>{t('greeting')}</h1>
              <p>{t('subtitle')}</p>
            </div>
            <span className="period">{t('month')}</span>
          </div>
          <div className="stats">
            <article className="balance-card">
              <div>
                <Wallet size={21} />
                <span>{t('total')}</span>
              </div>
              <strong>
                {money(
                  customerWallets.reduce(
                    (n, w) => n + BigInt(w.openingPaisa),
                    0n,
                  ),
                )}
              </strong>
              <small>
                {new Intl.NumberFormat(locale).format(customerWallets.length)} ·{' '}
                {t('wallets')}
              </small>
            </article>
            <article className="stat-card">
              <span className="transaction-icon positive">
                <ArrowDownLeft />
              </span>
              <span>{t('income')}</span>
              <strong>{money(1000000n)}</strong>
              <small>{t('month')}</small>
            </article>
            <article className="stat-card">
              <span className="transaction-icon">
                <ArrowUpRight />
              </span>
              <span>{t('expense')}</span>
              <strong>{money(125000n)}</strong>
              <small>{t('month')}</small>
            </article>
          </div>
          <div className="dashboard-grid">
            <section className="panel">
              {title('activity')}
              {chart()}
            </section>
            <section className="panel quick-entry">
              <span className="feature-icon">
                <Mic size={26} />
              </span>
              <h2>{t('smart')}</h2>
              <p>{t('example')}</p>
              <button className="primary" onClick={() => go('smart')}>
                <Mic size={18} />
                {t('smart')}
                <ChevronRight size={18} />
              </button>
              <button onClick={() => go('manual')}>{t('manual')}</button>
            </section>
          </div>
          <section className="section">
            <div className="section-heading">
              <h2>{t('wallets')}</h2>
              <button className="text-button" onClick={() => go('wallets')}>
                {t('all')}
                <ChevronRight size={16} />
              </button>
            </div>
            {walletCards()}
          </section>
          <div className="dashboard-grid">
            <section className="panel">
              <div className="section-heading">
                <h2>{t('recent')}</h2>
                <button
                  className="text-button"
                  onClick={() => go('transactions')}
                >
                  {t('all')}
                </button>
              </div>
              {transactionList()}
            </section>
            <section className="panel insight">
              <Sparkles />
              <span className="eyebrow">{t('computed')}</span>
              <h2>{t('insightTitle')}</h2>
              <p>{t('insightBody')}</p>
            </section>
          </div>
        </>
      );
    if (screen === 'transactions')
      return (
        <section className="panel">
          {title('transactions')}
          <label className="search">
            {t('search')}
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {transactionList(true)}
        </section>
      );
    if (screen === 'wallets')
      return (
        <>
          {title('wallets')}
          {walletCards()}
          <div className="actions">
            <button className="primary" onClick={() => go('newWallet')}>
              <Wallet size={18} />
              {t('newWallet')}
            </button>
            <button onClick={() => go('transfer')}>
              <ArrowLeftRight size={18} />
              {t('transfer')}
            </button>
          </div>
          <p>{t('balanceHint')}</p>
        </>
      );
    if (screen === 'smart')
      return (
        <section className="panel form-panel">
          {title('smart')}
          <div className="segmented">
            <button
              aria-pressed={mode === 'voice'}
              onClick={() => setMode('voice')}
            >
              <Mic size={18} />
              {t('voice')}
            </button>
            <button
              aria-pressed={mode === 'type'}
              onClick={() => setMode('type')}
            >
              <Keyboard size={18} />
              {t('type')}
            </button>
          </div>
          {mode === 'voice' && (
            <p role="status" className="notice">
              {t('voiceHint')}
            </p>
          )}
          <label>
            {t('transcript')}
            <textarea
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('example')}
            />
          </label>
          <p>{t('previewNote')}</p>
          <button className="primary" onClick={() => go('review')}>
            <Sparkles size={18} />
            {t('review')}
          </button>
        </section>
      );
    if (screen === 'review')
      return (
        <section className="panel form-panel">
          {title('review', 'reviewHint')}
          {rows.slice(0, 2).map((r, i) => (
            <article className="review-card" key={i}>
              <h3>{t(r.name)}</h3>
              <label>
                {t('amount')}
                <input
                  inputMode="decimal"
                  defaultValue={i === 0 ? '150' : '60'}
                />
              </label>
              {walletSelect()}
              <label>
                {t('date')}
                <input type="date" defaultValue="2026-11-27" />
              </label>
              <span className="badge">{t('draft')}</span>
            </article>
          ))}
          {disabledSave()}
        </section>
      );
    if (screen === 'transfer')
      return (
        <section className="panel form-panel">
          {title('transfer')}
          <p>{t('transferHint')}</p>
          {walletSelect('source')}
          {walletSelect('destination', 'bank')}
          {field('amount')}
          <label>
            {t('date')}
            <input type="date" defaultValue="2026-11-27" />
          </label>
          {disabledSave()}
        </section>
      );
    if (screen === 'budgets')
      return (
        <section className="panel">
          {title('budgets', 'budgetHint')}
          {(
            [
              { key: 'food', used: 104000n, limit: 500000n },
              { key: 'transport', used: 21000n, limit: 200000n },
            ] as const
          ).map((b) => (
            <article className="budget" key={b.key}>
              <h3>{t(b.key)}</h3>
              <p>
                {money(b.used)} / {money(b.limit)}
              </p>
              <progress
                value={Number(b.used)}
                max={Number(b.limit)}
                aria-label={t(b.key)}
              />
              <p>
                {t('remaining')}: {money(b.limit - b.used)}
              </p>
            </article>
          ))}
        </section>
      );
    if (screen === 'goals')
      return (
        <section className="panel form-panel">
          {title('goals', 'earmark')}
          <Target className="large-icon" />
          <h3>{t('emergency')}</h3>
          <p>
            {money(250000n)} / {money(5000000n)}
          </p>
          <progress value={5} max={100} aria-label={t('emergency')} />
        </section>
      );
    if (screen === 'loans')
      return (
        <section className="panel">
          {title('loans', 'loanHint')}
          <HandCoins className="large-icon" />
          <h3>{t('noLoans')}</h3>
          <p>
            {t('lent')}: {money(0n)} · {t('borrowed')}: {money(0n)}
          </p>
        </section>
      );
    if (screen === 'reports')
      return (
        <section className="panel">
          {title('reports')}
          <p>{t('month')}</p>
          {chart()}
          <dl className="report-values">
            <div>
              <dt>{t('income')}</dt>
              <dd>{money(1000000n)}</dd>
            </div>
            <div>
              <dt>{t('expense')}</dt>
              <dd>{money(125000n)}</dd>
            </div>
            <div>
              <dt>{t('net')}</dt>
              <dd>{money(875000n)}</dd>
            </div>
          </dl>
          <p>{t('balanceHint')}</p>
        </section>
      );
    if (screen === 'insights')
      return (
        <section className="panel insight">
          {title('insights')}
          <Sparkles className="large-icon" />
          <h3>{t('insightTitle')}</h3>
          <p>{t('insightBody')}</p>
          <span className="badge">{t('computed')}</span>
        </section>
      );
    if (screen === 'settings')
      return (
        <section className="panel form-panel">
          {title('settings')}
          <div className="setting-row">
            <span>{t('language')}</span>
            <button onClick={toggle}>
              {locale === 'en' ? 'বাংলা' : 'English'}
            </button>
          </div>
          <div className="setting-row">
            <span>{t('currency')}</span>
            <strong>BDT (৳)</strong>
          </div>
          <div className="setting-row">
            <span>{t('timezone')}</span>
            <strong>Asia/Dhaka</strong>
          </div>
          <div className="settings-extra-links">
            <button onClick={() => go('categories')}>{t('categories')}</button>
            <button onClick={() => go('myPlan')}>{t('myPlan')}</button>
          </div>
          <h3>{t('privacy')}</h3>
          <p>{t('privacyHint')}</p>
          <button onClick={() => go('delete')}>{t('delete')}</button>
        </section>
      );
    if (
      screen === 'auth' ||
      screen === 'signup' ||
      screen === 'reset' ||
      screen === 'verification'
    )
      return (
        <section className="panel form-panel">
          {title(screen)}
          <p>{t('authHint')}</p>
          {field('email', 'email')}
          {(screen === 'auth' || screen === 'signup') &&
            field('password', 'password')}
          <button className="primary" disabled>
            {t(screen)}
          </button>
          {(screen === 'auth' || screen === 'signup') && (
            <button disabled>{t('google')}</button>
          )}
        </section>
      );
    if (screen === 'detail')
      return (
        <section className="panel form-panel">
          {title('detail')}
          <h3>{t('breakfast')}</h3>
          <p className="detail-amount">{money(-15000n)}</p>
          <p>
            {t('cash')} · {t('food')}
          </p>
          <p>{formatBusinessDate('2026-11-27', locale)}</p>
          <span className="badge">{t('posted')}</span>
        </section>
      );
    if (screen === 'more')
      return (
        <section className="panel more-links">
          {[
            ...navigation.filter(
              (n) =>
                !['overview', 'transactions', 'smart', 'budgets'].includes(
                  n.key,
                ),
            ),
            { key: 'notifications' as const, icon: Bell },
            { key: 'queue' as const, icon: List },
            { key: 'categories' as const, icon: List },
            { key: 'myPlan' as const, icon: ShieldCheck },
          ].map((n) => button(n.key, n.icon))}
        </section>
      );
    return (
      <section className="panel form-panel state-panel">
        <ShieldCheck className="large-icon" />
        {title(screen)}
        <p>
          {t(
            screen === 'delete'
              ? 'deleteHint'
              : screen === 'notifications'
                ? 'noNotifications'
                : screen === 'queue'
                  ? 'noDrafts'
                  : screen === 'empty'
                    ? 'emptyHint'
                    : 'previewNote',
          )}
        </p>
        {screen === 'delete' ? (
          <button onClick={() => go('settings')}>{t('cancel')}</button>
        ) : (
          <button
            onClick={() => go(screen === 'noWallet' ? 'newWallet' : 'smart')}
          >
            {t(screen === 'noWallet' ? 'newWallet' : 'type')}
          </button>
        )}
      </section>
    );
  }
  return (
    <>
      <a className="skip-link" href="#main">
        {t('skip')}
      </a>
      <aside className="sidebar">
        <a
          className="brand"
          aria-label="TakaFlow"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go('overview');
          }}
        >
          <span className="brand-mark">
            <Leaf size={23} />
          </span>
          <span>TakaFlow</span>
        </a>
        <nav aria-label={t('navigation')}>
          {navigation.map((n) => button(n.key, n.icon))}
        </nav>
        <div className="sidebar-footer">
          <ShieldCheck size={18} />
          <span>{t('brandLine')}</span>
        </div>
      </aside>
      <div className="app">
        <header>
          <span className="mobile-brand">
            <span className="brand-mark">
              <Leaf size={20} />
            </span>
            TakaFlow
          </span>
          <span className="desktop-title">{t(screen)}</span>
          <div className="header-actions">
            <button
              data-testid="locale-toggle"
              onClick={toggle}
              lang={locale === 'en' ? 'bn' : 'en'}
            >
              {locale === 'en' ? 'বাংলা' : 'English'}
            </button>
            <button
              className="primary header-smart"
              onClick={() => go('smart')}
            >
              <Mic size={18} />
              {t('smart')}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <div className="preview-banner">
            <span className="badge">{t('preview')}</span>
            <a className="user-admin-link" href="/admin">
              {t('adminPreview')}
            </a>
            <label>
              {t('screen')}
              <select
                aria-label={t('screen')}
                value={screen}
                onChange={(e) => go(e.target.value as Key)}
              >
                {[...navigation.map((n) => n.key), ...extraScreens].map(
                  (key) => (
                    <option value={key} key={key}>
                      {t(key)}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          {content()}
          <section className="states">
            <h2>{t('designStates')}</h2>
            <p>{t('stateHint')}</p>
            <div>
              {(
                ['draft', 'pending', 'posted', 'offline', 'failed'] as const
              ).map((key) => (
                <span key={key} className={`badge status-${key}`}>
                  {key === 'posted' && <Check size={14} />} {t(key)}
                </span>
              ))}
            </div>
          </section>
          <footer>{t('previewNote')}</footer>
        </main>
      </div>
      <nav className="bottom-nav" aria-label={t('navigation')}>
        {button('overview', LayoutDashboard)}
        {button('transactions', List)}
        {button('smart', Mic)}
        {button('budgets', PieChart)}
        {button('more', MoreHorizontal)}
      </nav>
    </>
  );
}

export default function PreviewApp() {
  return (
    <DemoProvider>
      {location.pathname.startsWith('/admin') ? <AdminApp /> : <App />}
    </DemoProvider>
  );
}
