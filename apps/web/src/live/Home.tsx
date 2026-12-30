import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowsLeftRight,
  Eye,
  EyeSlash,
  Handshake,
  Plus,
} from '@phosphor-icons/react';
import {
  formatBusinessDate,
  type Locale,
} from '../../../../packages/shared/src/money';
import { displayMoney } from '../demo/components';
import { catalogName, intentName, today, type Intent } from './Finance';
import { ProviderLogo, TopicIcon } from './brand';
import type { Copy } from './copy';
import type { Workspace } from './types';

const colors = ['#3a1d47', '#f2a93b', '#2c7a4f', '#8a6fb0', '#c98b8b'];

export function Home({
  w,
  c,
  locale,
  openRecent,
  openWallets,
  start,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  openRecent: () => void;
  openWallets: () => void;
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
  const actions = [
    { key: 'expense', icon: ArrowUpRight, label: c.t('expense') },
    { key: 'income', icon: ArrowDownLeft, label: c.t('income') },
    { key: 'transfer', icon: ArrowsLeftRight, label: c.l('transferShort') },
    { key: 'debts', icon: Handshake, label: c.l('debts') },
  ] as const;

  return (
    <div className="tf-home">
      <section className="tf-balance" aria-label={c.l('totalBalance')}>
        <span className="tf-balance-label">{c.l('inHand')}</span>
        <strong
          className="tf-balance-value"
          aria-label={balanceVisible ? undefined : c.l('balanceHidden')}
        >
          {balanceVisible ? money(balance) : hidden}
        </strong>
        <button
          type="button"
          className="tf-balance-toggle"
          aria-label={c.l(balanceVisible ? 'hideBalance' : 'showBalance')}
          onClick={() => setBalanceVisible((visible) => !visible)}
        >
          {balanceVisible ? (
            <Eye size={16} aria-hidden="true" />
          ) : (
            <EyeSlash size={16} aria-hidden="true" />
          )}
          {c.l(balanceVisible ? 'hideBalance' : 'showBalance')}
        </button>
      </section>

      <div className="tf-month">
        <div className="tf-month-in">
          <span>
            <ArrowDownLeft size={13} weight="bold" aria-hidden="true" />
            {c.l('monthIncome')}
          </span>
          <strong>{balanceVisible ? money(w.monthly.income) : hidden}</strong>
        </div>
        <i aria-hidden="true" />
        <div>
          <span>
            <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
            {c.l('monthExpense')}
          </span>
          <strong>{balanceVisible ? money(w.monthly.expense) : hidden}</strong>
        </div>
      </div>

      <nav className="tf-actions" aria-label={c.l('quickActions')}>
        {actions.map(({ key, icon: Glyph, label }) => (
          <button key={key} type="button" onClick={() => start(key)}>
            <span>
              <Glyph size={26} weight="duotone" aria-hidden="true" />
            </span>
            {label}
          </button>
        ))}
      </nav>

      <section className="tf-section" aria-labelledby="tf-wallets">
        <div className="tf-section-head">
          <h2 id="tf-wallets">{c.b('wallets')}</h2>
          <button type="button" onClick={openWallets}>
            {active.length ? c.l('viewAll') : c.t('createWallet')}
          </button>
        </div>
        <div className="tf-wallets">
          {active.slice(0, 3).map((wallet) => {
            const provider = w.providers.find(
              (item) => item.id === wallet.provider_id,
            );
            return (
              <button
                type="button"
                key={wallet.id}
                className="tf-wallet"
                onClick={openWallets}
              >
                <ProviderLogo provider={provider} />
                <span className="tf-wallet-name">{wallet.name}</span>
                <strong>
                  {balanceVisible ? money(wallet.balance) : hidden}
                </strong>
              </button>
            );
          })}
          {active.length < 3 && (
            <button
              type="button"
              className="tf-wallet tf-wallet-add"
              onClick={openWallets}
            >
              <span className="tf-logo" data-tone="add">
                <Plus size={22} aria-hidden="true" />
              </span>
              <span className="tf-wallet-name">{c.l('addWallet')}</span>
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
              const income = x.intent === 'income' && !x.amount.startsWith('-');
              return (
                <li key={x.id} className="tf-row">
                  <TopicIcon text={name} intent={x.intent} />
                  <div className="tf-row-text">
                    <strong>{name}</strong>
                    <small>
                      {intentName(c, x.intent)},{' '}
                      {formatBusinessDate(x.date, locale)}
                    </small>
                  </div>
                  <strong className="tf-row-amount" data-positive={income}>
                    {income ? '+' : ''}
                    {money(x.amount.replace(/^-/, ''))}
                  </strong>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="tf-empty">{c.l('noRecords')}</p>
        )}
      </section>

      <MonthlySpending w={w} c={c} locale={locale} />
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
  const formatPercent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  return (
    <section
      className="tf-section customer-spending"
      aria-labelledby="monthly-spending"
    >
      <div className="tf-section-head">
        <h2 id="monthly-spending">{c.l('monthlySpending')}</h2>
      </div>
      {items.length ? (
        <ul className="tf-spend">
          {items.map((item, index) => {
            const share = Number((item.amount * 10000n) / total) / 10000;
            return (
              <li key={item.id}>
                <div>
                  <span title={item.name}>{item.name}</span>
                  <strong>
                    {displayMoney(item.amount, locale, w.decimals)}
                    <small>{formatPercent.format(share)}</small>
                  </strong>
                </div>
                <span className="tf-bar" aria-hidden="true">
                  <i
                    style={{
                      width: `${Math.max(share * 100, 2)}%`,
                      background: colors[index],
                    }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tf-empty">{c.l('noMonthlySpending')}</p>
      )}
    </section>
  );
}
