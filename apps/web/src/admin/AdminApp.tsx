import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  SlidersHorizontal,
  Ticket,
  Landmark,
  Tags,
  LifeBuoy,
  ScrollText,
  Settings,
  Leaf,
  PanelLeftClose,
  Menu,
  Plus,
  Gift,
  ShieldCheck,
  UserPlus,
  MessageSquare,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import { useSaasLocale, type TextKey } from '../demo/locale';
import { DEMO_NOW } from '../../../../packages/shared/src/saas/model';
import { AdminCatalog } from './AdminCatalog';
import { AdminPlans, AdminCodes, AdminSubscriptions } from './AdminCommerce';
import { AdminUsers, UsersTable, UserDetail } from './AdminUsers';
import { AdminSupport, AdminPlatform, AuditList } from './AdminOperations';
import './admin.css';
const routes = [
  { key: 'overview', icon: LayoutDashboard, group: 'workspace' },
  { key: 'users', icon: Users, group: 'workspace' },
  { key: 'subscriptions', icon: CreditCard, group: 'commerce' },
  { key: 'plans', icon: SlidersHorizontal, group: 'commerce' },
  { key: 'codes', icon: Ticket, group: 'commerce' },
  { key: 'providers', icon: Landmark, group: 'catalog' },
  { key: 'categories', icon: Tags, group: 'catalog' },
  { key: 'support', icon: LifeBuoy, group: 'operations' },
  { key: 'audit', icon: ScrollText, group: 'operations' },
  { key: 'platform', icon: Settings, group: 'operations' },
] as const;
type Route = (typeof routes)[number]['key'];
const currentRoute = (): Route =>
  routes.find((r) => r.key === location.hash.slice(1))?.key ?? 'overview';
export function AdminApp() {
  const { state } = useDemo();
  const { locale, t, toggle } = useSaasLocale();
  const [route, setRoute] = useState<Route>(currentRoute);
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [createCode, setCreateCode] = useState(false);
  useEffect(() => {
    const sync = () => setRoute(currentRoute());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);
  function go(next: Route) {
    location.hash = next;
    setRoute(next);
    setMenu(false);
    window.scrollTo({ top: 0 });
  }
  const number = (value: number) =>
    new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD').format(value);
  const paid = state.users.filter((u) => u.planId === 'pro').length;
  const complimentary = state.users.filter(
    (u) =>
      u.planId !== 'pro' &&
      state.grants.some((g) => g.userId === u.id && g.expiresAt > DEMO_NOW),
  ).length;
  const free = state.users.length - paid - complimentary;
  const open = state.tickets.filter((t) => t.status === 'open').length;
  const data = Array.from({ length: 7 }, (_, i) => {
    const day = `2026-11-${21 + i}`;
    return { day, count: state.users.filter((u) => u.joined === day).length };
  });
  function overview() {
    return (
      <>
        <div className="admin-hero">
          <div>
            <span className="admin-eyebrow">{t('helpSample')}</span>
            <h1>{t('overviewTitle')}</h1>
            <p>{t('overviewSubtitle')}</p>
          </div>
          <button
            className="primary"
            onClick={() => {
              setCreateCode(true);
              go('codes');
            }}
          >
            <Plus size={18} />
            {t('newCode')}
          </button>
        </div>
        <div className="admin-kpis">
          {[
            {
              label: 'totalUsers',
              value: state.users.length,
              detail: 'allAccounts',
              icon: Users,
            },
            {
              label: 'paidUsers',
              value: paid,
              detail: 'activeBilling',
              icon: CreditCard,
            },
            {
              label: 'complimentary',
              value: complimentary,
              detail: 'noCharge',
              icon: Gift,
            },
            {
              label: 'openTickets',
              value: open,
              detail: 'needsAttention',
              icon: MessageSquare,
            },
          ].map((k, i) => (
            <article key={k.label} className={`admin-kpi kpi-${i}`}>
              <div>
                <span>{t(k.label as TextKey)}</span>
                <span className="kpi-icon">
                  <k.icon size={20} />
                </span>
              </div>
              <strong>{number(k.value)}</strong>
              <p>{t(k.detail as TextKey)}</p>
            </article>
          ))}
        </div>
        <div className="admin-charts">
          <section className="admin-panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>{t('signupTrend')}</h2>
                <p>{t('lastSeven')}</p>
              </div>
              <span className="saas-badge green">
                <UserPlus size={15} />
                {number(state.users.length)}
              </span>
            </div>
            <div
              className="signup-bars"
              role="img"
              aria-label={data
                .map((d) => `${d.day}: ${number(d.count)}`)
                .join('; ')}
            >
              {data.map((d) => (
                <div className="signup-column" key={d.day}>
                  <span className="bar-number">{number(d.count)}</span>
                  <div
                    className="signup-bar"
                    style={{ height: `${d.count * 48 + 4}px` }}
                  />
                  <span>{number(Number(d.day.slice(-2)))}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="admin-panel mix-panel">
            <h2>{t('accessMix')}</h2>
            <div className="mix-body">
              <div
                className="access-ring"
                style={{
                  background: `conic-gradient(var(--primary) 0 ${(paid / state.users.length) * 100}%, #9bceaf ${(paid / state.users.length) * 100}% ${((paid + complimentary) / state.users.length) * 100}%, var(--surface-muted) 0 100%)`,
                }}
                aria-hidden="true"
              >
                <div>
                  <strong>{number(state.users.length)}</strong>
                  <small>{t('users')}</small>
                </div>
              </div>
              <dl>
                {[
                  { label: 'paid', value: paid },
                  { label: 'complimentary', value: complimentary },
                  { label: 'free', value: free },
                ].map((x, i) => (
                  <div key={x.label}>
                    <dt>
                      <span className={`mix-dot mix-${i}`} />
                      {t(x.label as TextKey)}
                    </dt>
                    <dd>{number(x.value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </div>
        <div className="admin-main-grid">
          <section className="admin-panel users-panel">
            <div className="panel-heading">
              <h2>{t('recentUsers')}</h2>
              <button className="admin-text-button" onClick={() => go('users')}>
                {t('viewAll')}
              </button>
            </div>
            <UsersTable locale={locale} t={t} onSelect={setSelected} compact />
          </section>
          <div className="admin-side-stack">
            <section className="admin-panel readiness">
              <h2>{t('readiness')}</h2>
              <div>
                <CheckCircle2 size={18} />
                <span>{t('catalogReady')}</span>
              </div>
              <div>
                <ShieldCheck size={18} />
                <span>{t('limitsOff')}</span>
              </div>
              <div>
                <CircleDashed size={18} />
                <span>{t('billingNotConnected')}</span>
              </div>
              <div>
                <CircleDashed size={18} />
                <span>{t('authNotConnected')}</span>
              </div>
            </section>
            <section className="admin-panel">
              <h2>{t('activity')}</h2>
              <AuditList locale={locale} t={t} compact />
            </section>
          </div>
        </div>
      </>
    );
  }
  function content() {
    switch (route) {
      case 'overview':
        return overview();
      case 'users':
        return <AdminUsers locale={locale} t={t} onSelect={setSelected} />;
      case 'subscriptions':
        return <AdminSubscriptions locale={locale} t={t} />;
      case 'plans':
        return <AdminPlans locale={locale} t={t} />;
      case 'codes':
        return (
          <AdminCodes locale={locale} t={t} createInitially={createCode} />
        );
      case 'providers':
      case 'categories':
        return <AdminCatalog key={route} type={route} locale={locale} t={t} />;
      case 'support':
        return <AdminSupport locale={locale} t={t} onSelect={setSelected} />;
      case 'audit':
        return <AuditList locale={locale} t={t} />;
      case 'platform':
        return <AdminPlatform locale={locale} t={t} />;
    }
  }
  return (
    <div className="admin-root">
      <a className="skip-link" href="#admin-main">
        {t('skip')}
      </a>
      {menu && (
        <button
          className="admin-scrim"
          onClick={() => setMenu(false)}
          aria-label={t('close')}
        />
      )}
      <aside
        id="operator-navigation"
        className={`admin-sidebar ${menu ? 'is-open' : ''}`}
      >
        <a className="admin-brand" href="/admin">
          <span>
            <Leaf size={24} />
          </span>
          TakaFlow
        </a>
        <div className="workspace-switch">
          <span className="workspace-icon">
            <ShieldCheck size={20} />
          </span>
          <div>
            <strong>{t('adminSpace')}</strong>
            <small>{t('superAdmin')}</small>
          </div>
          <ChevronDown size={16} />
        </div>
        <nav aria-label={t('navigation')}>
          {(['workspace', 'commerce', 'catalog', 'operations'] as const).map(
            (group) => (
              <div className="nav-group" key={group}>
                <span>{t(group)}</span>
                {routes
                  .filter((r) => r.group === group)
                  .map((r) => (
                    <button
                      key={r.key}
                      onClick={() => {
                        setCreateCode(false);
                        go(r.key);
                      }}
                      aria-current={route === r.key ? 'page' : undefined}
                      className={route === r.key ? 'selected' : ''}
                    >
                      <r.icon size={19} />
                      <span>{t(r.key)}</span>
                      {r.key === 'support' && <small>{number(open)}</small>}
                    </button>
                  ))}
              </div>
            ),
          )}
        </nav>
        <a className="admin-app-link" href="/">
          <ExternalLink size={17} />
          {t('openApp')}
        </a>
        <div className="operator">
          <span className="operator-avatar">TF</span>
          <div>
            <strong>{t('owner')}</strong>
            <small>{t('superAdmin')}</small>
          </div>
          <ShieldCheck size={17} />
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-header">
          <div>
            <button
              className="admin-menu"
              aria-expanded={menu}
              aria-controls="operator-navigation"
              onClick={() => setMenu(!menu)}
              aria-label={t('menu')}
            >
              {menu ? <PanelLeftClose size={21} /> : <Menu size={21} />}
            </button>
            <span className="admin-breadcrumb">
              {t('admin')}
              <span>/</span>
              <strong>{t(route)}</strong>
            </span>
          </div>
          <div>
            <span className="header-demo">
              <span />
              {t('localOnly')}
            </span>
            <button
              data-testid="locale-toggle"
              onClick={toggle}
              lang={locale === 'en' ? 'bn' : 'en'}
            >
              {locale === 'en' ? 'বাংলা' : 'English'}
            </button>
            <span className="operator-avatar header-avatar">TF</span>
          </div>
        </header>
        <main id="admin-main" tabIndex={-1}>
          <div className="admin-demo-banner">
            <span>
              <ShieldCheck size={16} />
              {t('demo')}
            </span>
            <p>{t('demoNote')}</p>
          </div>
          {route !== 'overview' && (
            <div className="admin-page-title">
              <h1>{t(route)}</h1>
              <span>{t('dateRange')}</span>
            </div>
          )}
          {content()}
        </main>
      </div>
      {selected && (
        <UserDetail
          key={selected}
          id={selected}
          locale={locale}
          t={t}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
