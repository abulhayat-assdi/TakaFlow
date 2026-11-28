import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Layers3 } from 'lucide-react';
import {
  formatBusinessDate,
  type Locale,
} from '../../../../packages/shared/src/money';
import { displayMoney } from '../demo/components';
import { catalogName, intentName } from './Finance';
import type { Copy } from './copy';
import type { Workspace } from './types';

const colors = ['#02863f', '#ffca55', '#08b99d', '#985de7', '#7698f6'];

export function Home({
  w,
  c,
  locale,
  openRecent,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  openRecent: () => void;
}) {
  const [balanceVisible, setBalanceVisible] = useState(true);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const balance = w.wallets.reduce(
    (sum, wallet) => sum + BigInt(wallet.balance),
    0n,
  );
  const hasWallet = w.wallets.some((wallet) => !wallet.archived);
  const money = (value: string | bigint) =>
    displayMoney(value, locale, w.decimals);

  return (
    <div className="customer-home">
      <h1 className="customer-greeting">
        <span>{c.l(greeting)}</span>
        {w.profile.display_name.trim() || w.profile.contact_email}{' '}
        <span aria-hidden="true" className="customer-wave">
          👋
        </span>
      </h1>
      <div className="customer-balances">
        <article className="customer-balance">
          <span className="customer-balance-icon">
            <Layers3 size={25} aria-hidden="true" />
          </span>
          <div>
            <span>{c.l('totalBalance')}</span>
            <strong
              aria-label={balanceVisible ? undefined : c.l('balanceHidden')}
            >
              {balanceVisible ? money(balance) : '••••••'}
            </strong>
          </div>
          <button
            type="button"
            className="customer-balance-toggle"
            aria-label={c.l(balanceVisible ? 'hideBalance' : 'showBalance')}
            onClick={() => setBalanceVisible((visible) => !visible)}
          >
            {balanceVisible ? (
              <Eye size={21} aria-hidden="true" />
            ) : (
              <EyeOff size={21} aria-hidden="true" />
            )}
          </button>
        </article>
        <article className="customer-metric customer-income">
          <span className="customer-metric-icon">
            <ArrowUp size={21} aria-hidden="true" />
          </span>
          <div>
            <span>{c.l('totalIncome')}</span>
            <strong>{money(w.monthly.income)}</strong>
          </div>
        </article>
        <article className="customer-metric customer-expense">
          <span className="customer-metric-icon">
            <ArrowDown size={21} aria-hidden="true" />
          </span>
          <div>
            <span>{c.l('totalExpense')}</span>
            <strong>{money(w.monthly.expense)}</strong>
          </div>
        </article>
      </div>
      <div className="customer-home-details">
        <MonthlySpending w={w} c={c} locale={locale} />
        <section className="panel live-recent" data-has-wallet={hasWallet}>
          <div className="live-section-heading">
            <h2>{c.b('recent')}</h2>
            <button onClick={openRecent}>
              {hasWallet ? c.l('viewAll') : c.t('createWallet')}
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
                  <strong>{money(x.amount)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="live-empty">{c.l('noRecords')}</p>
          )}
        </section>
      </div>
    </div>
  );
}

function MonthlySpending({
  w,
  c,
  locale,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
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
    .filter((row) => row.amount > 0n);
  const total = spending.reduce((sum, row) => sum + row.amount, 0n);
  const items =
    spending.length > colors.length
      ? [
          ...spending.slice(0, colors.length - 1),
          {
            id: 'combined',
            name: c.l('otherSpending'),
            amount: spending
              .slice(colors.length - 1)
              .reduce((sum, row) => sum + row.amount, 0n),
          },
        ]
      : spending;
  let cumulative = 0n;
  const stops = items.map((row, index) => {
    const start = Number((cumulative * 10000n) / total) / 100;
    cumulative += row.amount;
    const end = Number((cumulative * 10000n) / total) / 100;
    return `${colors[index]} ${start}% ${end}%`;
  });
  const formatPercent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  return (
    <section className="customer-spending" aria-labelledby="monthly-spending">
      <h2 id="monthly-spending">{c.l('monthlySpending')}</h2>
      <div className="customer-spending-layout">
        <div
          className="customer-spending-ring"
          style={{
            background: stops.length
              ? `conic-gradient(${stops.join(', ')})`
              : undefined,
          }}
        >
          <div>
            <span>{c.t('expense')}</span>
            <strong>
              {displayMoney(w.monthly.expense, locale, w.decimals)}
            </strong>
          </div>
        </div>
        {items.length ? (
          <ul className="customer-spending-legend">
            {items.map((item, index) => (
              <li key={item.id}>
                <span
                  className="customer-spending-dot"
                  style={{ backgroundColor: colors[index] }}
                />
                <span title={item.name}>{item.name}</span>
                <strong>
                  {formatPercent.format(
                    Number((item.amount * 10000n) / total) / 10000,
                  )}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="live-empty">{c.l('noMonthlySpending')}</p>
        )}
      </div>
    </section>
  );
}
