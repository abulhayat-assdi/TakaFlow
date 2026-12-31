import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowsLeftRight,
  CaretRight,
  CheckCircle,
  Circle,
  Eye,
  EyeSlash,
  Handshake,
  Plus,
  Receipt,
} from '@phosphor-icons/react';
import {
  formatBusinessDate,
  type Locale,
} from '../../../../packages/shared/src/money';
import { displayMoney } from '../demo/components';
import { catalogName, intentName, today, type Intent } from './Finance';
import { TopicIcon } from './brand';
import { WalletCard } from './WalletCard';
import { Columns, Donut, Ring, chartColors } from './charts';
import type { Copy } from './copy';
import type { Workspace } from './types';

export function Home({
  w,
  c,
  locale,
  openRecent,
  openWallets,
  openBudgets,
  start,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  openRecent: () => void;
  openWallets: () => void;
  openBudgets: () => void;
  start: (intent: Intent | 'debts') => void;
}) {
  const [balanceVisible, setBalanceVisible] = useState(true);
  const active = w.wallets.filter((wallet) => !wallet.archived);
  const balance = active.reduce(
    (sum, wallet) => sum + BigInt(wallet.balance),
    0n,
  );
  const money = (value: string | bigint) =>
    displayMoney(value, locale, w.decimals);
  const hidden = '••••••';
  const day = today();
  const todays = w.transactions.filter((x) => x.date === day);
  const recent = (todays.length ? todays : w.transactions).slice(0, 6);
  const income = BigInt(w.monthly.income);
  const spent = BigInt(w.monthly.expense);
  const saved = income - spent;
  const actions = [
    { key: 'expense', icon: ArrowUpRight, label: c.t('expense') },
    { key: 'income', icon: ArrowDownLeft, label: c.t('income') },
    { key: 'transfer', icon: ArrowsLeftRight, label: c.l('transferShort') },
    { key: 'debts', icon: Handshake, label: c.l('debts') },
  ] as const;
  const fresh = !active.length || !w.transactions.length || !w.budgets.length;

  // Spending of the last seven days, oldest first.
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.parse(day + 'T00:00:00Z') - (6 - i) * 864e5)
      .toISOString()
      .slice(0, 10);
    const total = w.transactions
      .filter((x) => x.date === date && x.intent === 'expense')
      .reduce((sum, x) => sum + Math.abs(Number(x.amount)), 0);
    const label = new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en', {
      weekday: 'narrow',
      timeZone: 'UTC',
    }).format(new Date(date + 'T00:00:00Z'));
    return { total, label };
  });

  return (
    <div className="tf-home" data-fresh={fresh || undefined}>
      <div className="tf-home-main">
        <section className="tf-hero" aria-label={c.l('totalBalance')}>
          <div className="tf-hero-top">
            <span className="tf-balance-label">{c.l('inHand')}</span>
            <button
              type="button"
              className="tf-balance-toggle"
              aria-label={c.l(balanceVisible ? 'hideBalance' : 'showBalance')}
              onClick={() => setBalanceVisible((visible) => !visible)}
            >
              {balanceVisible ? (
                <Eye size={18} aria-hidden="true" />
              ) : (
                <EyeSlash size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          <strong
            className="tf-balance-value"
            aria-label={balanceVisible ? undefined : c.l('balanceHidden')}
          >
            {balanceVisible ? money(balance) : hidden}
          </strong>
          <div className="tf-hero-stats">
            <div>
              <span>
                <ArrowDownLeft size={14} weight="bold" aria-hidden="true" />
                {c.l('monthIncome')}
              </span>
              <strong>{balanceVisible ? money(income) : hidden}</strong>
            </div>
            <div>
              <span>
                <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                {c.l('monthExpense')}
              </span>
              <strong>{balanceVisible ? money(spent) : hidden}</strong>
            </div>
            <div className="tf-hero-week">
              <span>{c.l('last7')}</span>
              <Columns
                values={week.map((x) => x.total)}
                labels={week.map((x) => x.label)}
                height={38}
              />
            </div>
          </div>
        </section>

        <nav className="tf-actions" aria-label={c.l('quickActions')}>
          {actions.map(({ key, icon: Glyph, label }) => (
            <button
              key={key}
              type="button"
              data-kind={key}
              onClick={() => start(key)}
            >
              <span>
                <Glyph size={24} weight="bold" aria-hidden="true" />
              </span>
              {label}
            </button>
          ))}
        </nav>

        {fresh && (
          <section className="tf-start" aria-labelledby="tf-start">
            <div>
              <h2 id="tf-start">{c.l('getStarted')}</h2>
              <p>{c.l('getStartedHint')}</p>
            </div>
            <ol>
              {[
                {
                  done: active.length > 0,
                  text: c.l('stepWallet'),
                  go: openWallets,
                },
                {
                  done: w.transactions.length > 0,
                  text: c.l('stepEntry'),
                  go: () => start('expense'),
                },
                {
                  done: w.budgets.length > 0,
                  text: c.l('stepBudget'),
                  go: openBudgets,
                },
              ].map((step, i) => (
                <li key={i} data-done={step.done}>
                  <button type="button" onClick={step.go}>
                    {step.done ? (
                      <CheckCircle size={26} weight="fill" aria-hidden="true" />
                    ) : (
                      <Circle size={26} aria-hidden="true" />
                    )}
                    <span>{step.text}</span>
                    <CaretRight size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="tf-section" aria-labelledby="tf-wallets">
          <div className="tf-section-head">
            <h2 id="tf-wallets">{c.b('wallets')}</h2>
            <button type="button" onClick={openWallets}>
              {active.length ? c.l('viewAll') : c.t('createWallet')}
            </button>
          </div>
          <div className="tf-wallets">
            {active.slice(0, 4).map((wallet) => (
              <WalletCard
                key={wallet.id}
                wallet={wallet}
                provider={w.providers.find(
                  (item) => item.id === wallet.provider_id,
                )}
                locale={locale}
                amount={balanceVisible ? money(wallet.balance) : hidden}
                onClick={openWallets}
              />
            ))}
            {active.length < 4 && (
              <button
                type="button"
                className="tf-wallet-add"
                onClick={openWallets}
              >
                <span aria-hidden="true">
                  <Plus size={22} weight="bold" />
                </span>
                <span>{c.l('addWallet')}</span>
              </button>
            )}
          </div>
        </section>

        <section className="tf-section" aria-labelledby="tf-today">
          <div className="tf-section-head">
            <h2 id="tf-today">
              {todays.length || !w.transactions.length
                ? c.l('todayLedger')
                : c.b('recent')}
            </h2>
            <button type="button" onClick={openRecent}>
              {c.l('openLedger')}
            </button>
          </div>
          {recent.length ? (
            <ul className="tf-list">
              {recent.map((x) => {
                const name = x.note || intentName(c, x.intent);
                const positive =
                  x.intent === 'income' && !x.amount.startsWith('-');
                return (
                  <li key={x.id} className="tf-row">
                    <TopicIcon text={name} intent={x.intent} />
                    <div className="tf-row-text">
                      <strong>{name}</strong>
                      <small>
                        {intentName(c, x.intent)} ·{' '}
                        {formatBusinessDate(x.date, locale)}
                      </small>
                    </div>
                    <strong className="tf-row-amount" data-positive={positive}>
                      {positive ? '+' : '−'}
                      {money(x.amount.replace(/^-/, ''))}
                    </strong>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={Receipt}
              title={c.l('emptyLedger')}
              text={c.l('emptyLedgerHint')}
              action={c.l('addEntry')}
              onAction={() => start('expense')}
            />
          )}
        </section>
      </div>

      <aside className="tf-home-side">
        <MonthlySpending w={w} c={c} locale={locale} saved={saved} />
        <Budgets w={w} c={c} locale={locale} open={openBudgets} />
        <Upcoming w={w} c={c} locale={locale} />
      </aside>
    </div>
  );
}

export function EmptyState({
  icon: Glyph,
  title,
  text,
  action,
  onAction,
}: {
  icon: typeof Receipt;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="tf-empty-state">
      <span className="tf-empty-art" aria-hidden="true">
        <Glyph size={30} weight="duotone" />
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
      {action && (
        <button type="button" className="primary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

function MonthlySpending({
  w,
  c,
  locale,
  saved,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  saved: bigint;
}) {
  const spending = (w.monthlyBreakdown ?? [])
    .map((row) => ({
      id: row.id ?? 'uncategorized',
      name: row.name
        ? catalogName(
            {
              name: row.name,
              name_en: row.name_en ?? undefined,
              name_bn: row.name_bn ?? undefined,
            },
            locale,
          )
        : c.l('otherSpending'),
      amount: BigInt(row.total),
    }))
    .filter((row) => row.amount > 0n)
    .sort((a, b) => (b.amount > a.amount ? 1 : -1));
  const total = spending.reduce((sum, row) => sum + row.amount, 0n);
  const limit = chartColors.length;
  const items =
    spending.length > limit
      ? [
          ...spending.slice(0, limit - 1),
          {
            id: 'combined',
            name: c.l('otherSpending'),
            amount: spending
              .slice(limit - 1)
              .reduce((sum, row) => sum + row.amount, 0n),
          },
        ]
      : spending;
  const formatPercent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const shares = items.map((item) =>
    total ? Number((item.amount * 10000n) / total) / 10000 : 0,
  );
  return (
    <section
      className="tf-card customer-spending"
      aria-labelledby="monthly-spending"
    >
      <div className="tf-section-head">
        <h2 id="monthly-spending">{c.l('monthlySpending')}</h2>
      </div>
      {items.length ? (
        <>
          <div className="tf-spend-chart">
            <Donut
              parts={items.map((_, i) => ({
                share: shares[i] ?? 0,
                color: chartColors[i] ?? 'var(--c6)',
              }))}
              size={150}
              thickness={18}
            >
              <small>{c.l('monthExpense')}</small>
              <strong>{displayMoney(total, locale, w.decimals)}</strong>
            </Donut>
            {saved > 0n && (
              <p className="tf-saved">
                <span>{c.l('savedMonth')}</span>
                <strong>{displayMoney(saved, locale, w.decimals)}</strong>
              </p>
            )}
          </div>
          <ul className="tf-spend">
            {items.map((item, index) => (
              <li key={item.id}>
                <i
                  aria-hidden="true"
                  style={{ background: chartColors[index] ?? 'var(--c6)' }}
                />
                <span title={item.name}>{item.name}</span>
                <strong>
                  {displayMoney(item.amount, locale, w.decimals)}
                  <small>{formatPercent.format(shares[index] ?? 0)}</small>
                </strong>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState
          icon={Receipt}
          title={c.l('noMonthlySpending')}
          text={c.l('emptySpendHint')}
        />
      )}
    </section>
  );
}

function Budgets({
  w,
  c,
  locale,
  open,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  open: () => void;
}) {
  const month = today().slice(0, 7);
  const budgets = w.budgets.filter((x) => x.month.startsWith(month));
  return (
    <section className="tf-card" aria-labelledby="tf-budgets">
      <div className="tf-section-head">
        <h2 id="tf-budgets">{c.b('budgets')}</h2>
        <button type="button" onClick={open}>
          {budgets.length ? c.l('viewAll') : c.l('setBudget')}
        </button>
      </div>
      {budgets.length ? (
        <ul className="tf-budget-list">
          {budgets.slice(0, 4).map((x) => (
            <BudgetRow key={x.id} budget={x} w={w} c={c} locale={locale} />
          ))}
        </ul>
      ) : (
        <p className="tf-muted">{c.l('noBudgetHint')}</p>
      )}
    </section>
  );
}

export function BudgetRow({
  budget: x,
  w,
  c,
  locale,
}: {
  budget: Workspace['budgets'][number];
  w: Workspace;
  c: Copy;
  locale: Locale;
}) {
  const spent = BigInt(x.spent);
  const limit = BigInt(x.limit_paisa);
  const share = limit ? Number((spent * 1000n) / limit) / 1000 : 0;
  const rest = limit - spent;
  return (
    <li className="tf-budget-row">
      <Ring share={share} size={46} thickness={5}>
        <small>
          {new Intl.NumberFormat(locale).format(
            Math.round(Math.min(share, 9.99) * 100),
          )}
          %
        </small>
      </Ring>
      <div>
        <strong>
          {catalogName(
            w.categories.find((k) => k.id === x.category_id) ?? {},
            locale,
          )}
        </strong>
        <small data-over={rest < 0n}>
          {displayMoney(rest < 0n ? -rest : rest, locale, w.decimals)}{' '}
          {c.l(rest < 0n ? 'over' : 'left')}
        </small>
      </div>
      <span className="tf-budget-of">
        {displayMoney(spent, locale, w.decimals)}
        <small> / {displayMoney(limit, locale, w.decimals)}</small>
      </span>
    </li>
  );
}

function Upcoming({ w, c, locale }: { w: Workspace; c: Copy; locale: Locale }) {
  const items = w.recurring
    .filter((x) => x.active)
    .sort((a, b) => a.next_date.localeCompare(b.next_date))
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="tf-card" aria-labelledby="tf-upcoming">
      <div className="tf-section-head">
        <h2 id="tf-upcoming">{c.l('upcoming')}</h2>
      </div>
      <ul className="tf-list tf-list-plain">
        {items.map((x) => (
          <li key={x.id} className="tf-row">
            <TopicIcon text={x.label} intent={x.draft.intent} />
            <div className="tf-row-text">
              <strong>{x.label}</strong>
              <small>{formatBusinessDate(x.next_date, locale)}</small>
            </div>
            <strong className="tf-row-amount">
              {displayMoney(
                x.draft.amount.replace(/^-/, ''),
                locale,
                w.decimals,
              )}
            </strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
