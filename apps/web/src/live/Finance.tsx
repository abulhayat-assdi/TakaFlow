import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  parseAmount,
  formatBusinessDate,
  normalizeDigits,
  type Locale,
} from '../../../../packages/shared/src/money';
import type { Workspace, EventRow, Catalog, Wallet } from './types';
import { Field, Notice, Modal, displayMoney } from '../demo/components';
import { localError, type Copy } from './copy';
import { request } from './client';
import { ProviderLogo, TopicIcon } from './brand';
import { WalletCard } from './WalletCard';
import { EmptyState, BudgetRow } from './Home';
import { Donut, chartColors } from './charts';
import {
  ArrowLeft,
  GearSix,
  BookOpenText,
  MagnifyingGlass,
  Target,
  Wallet as WalletIcon,
} from '@phosphor-icons/react';
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'short',
  }).format(new Date());
export const amount = (v: FormDataEntryValue | null, signed = false) => {
  const raw = normalizeDigits(String(v ?? '').trim());
  if (signed && /^0(?:\.0{1,2})?$/.test(raw)) return '0';
  if (signed && raw.startsWith('-'))
    return (-parseAmount(raw.slice(1))).toString();
  return parseAmount(raw).toString();
};
export type Send = (
  url: string,
  data: unknown,
  key?: string,
) => Promise<unknown>;
export type FinanceProps = {
  w: Workspace;
  c: Copy;
  locale: Locale;
  token: string;
  send: Send;
  user: string;
};
export function Options({ items }: { items: { id: string; name: string }[] }) {
  return (
    <>
      {items.map((i) => (
        <option key={i.id} value={i.id}>
          {i.name}
        </option>
      ))}
    </>
  );
}
export function Input({
  name,
  label,
  type = 'text',
  value,
  required = true,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <input
        name={name}
        required={required}
        type={type}
        defaultValue={value}
        inputMode={name === 'amount' ? 'decimal' : undefined}
      />
    </Field>
  );
}
export function Form({
  c,
  submit,
  children,
  button,
  disabled,
  tone = 'primary',
}: {
  c: Copy;
  submit: (data: FormData) => Promise<unknown>;
  children?: ReactNode;
  button?: string;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'danger';
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMessage('');
    try {
      await submit(new FormData(form));
      setError(false);
      setMessage(c.l('done'));
    } catch (err) {
      setError(true);
      setMessage(localError(err, c));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="saas-form panel" onSubmit={onSubmit}>
      {children}
      {message && <Notice kind={error ? 'error' : 'success'}>{message}</Notice>}
      <button className={tone} disabled={busy || disabled}>
        {button ?? c.l('save')}
      </button>
    </form>
  );
}
export const value = (form: FormData, name: string) =>
  String(form.get(name) ?? '');
export const catalogName = (
  x: { name_en?: string; name_bn?: string; name?: string },
  locale: Locale,
) => (locale === 'bn' ? x.name_bn : x.name_en) || x.name || '—';
export const providerKinds = ['cash', 'mobile', 'bank'] as const;
export const providerTones = { cash: 'mint', mobile: 'violet', bank: 'teal' };

export function WalletProviderMark({
  provider,
}: {
  provider?: Pick<Catalog, 'kind' | 'code' | 'logo'>;
}) {
  return <ProviderLogo provider={provider} size={42} />;
}

export function matchesProvider(provider: Catalog, query: string) {
  const term = query.trim().toLowerCase();
  return [provider.name_en, provider.name_bn, provider.code].some((name) =>
    name?.toLowerCase().includes(term),
  );
}

const walletSuffix = (wallet: Wallet) =>
  wallet.card_last_four || wallet.mobile_number?.slice(-4);

export function walletOptions(wallets: Wallet[]) {
  return wallets
    .filter((wallet) => !wallet.archived)
    .map((wallet) => {
      const suffix = walletSuffix(wallet);
      return {
        id: wallet.id,
        name: suffix ? `${wallet.name} · •••• ${suffix}` : wallet.name,
      };
    });
}

function WalletIdentifier({
  kind,
  code,
  c,
  wallet,
}: {
  kind?: string;
  code?: string;
  c: Copy;
  wallet?: Wallet;
}) {
  if (kind === 'bank')
    return (
      <Field label={c.l('cardLastFour')}>
        <input
          name="cardLastFour"
          inputMode="numeric"
          pattern="[0-9০-৯]{4}"
          maxLength={4}
          defaultValue={wallet?.card_last_four ?? ''}
        />
      </Field>
    );
  if (kind === 'mobile')
    return (
      <Field
        label={c.l(
          code === 'bkash'
            ? 'bkashNumber'
            : code === 'nagad'
              ? 'nagadNumber'
              : 'walletMobile',
        )}
      >
        <input
          name="mobileNumber"
          type="tel"
          required={code === 'bkash'}
          maxLength={24}
          placeholder="01XXXXXXXXX"
          defaultValue={wallet?.mobile_number ?? ''}
        />
      </Field>
    );
  return null;
}

function walletIdentifier(form: FormData) {
  const cardLastFour = value(form, 'cardLastFour').trim();
  const mobileNumber = value(form, 'mobileNumber').trim();
  return {
    ...(cardLastFour ? { cardLastFour } : {}),
    ...(mobileNumber ? { mobileNumber } : {}),
  };
}

/** The bank, mobile service or cash choice, shared by adding and by wallet settings. */
function ProviderPicker({
  w,
  c,
  locale,
  chosen,
  setChosen,
}: {
  w: Workspace;
  c: Copy;
  locale: Locale;
  chosen: string;
  setChosen: (id: string) => void;
}) {
  const active = w.providers.filter((provider) => provider.active !== false);
  const start =
    active.find((provider) => provider.id === chosen)?.kind ??
    active.find((provider) => provider.kind === 'cash')?.kind ??
    'cash';
  const [kind, setKind] = useState(start);
  const [query, setQuery] = useState('');
  const available = active.filter((provider) => provider.kind === kind);
  const visible = available.filter((provider) =>
    matchesProvider(provider, query),
  );
  return (
    <fieldset className="provider-fieldset">
      <legend>{c.t('chooseProvider')}</legend>
      <div
        className="live-choice-bar"
        role="group"
        aria-label={c.l('providerType')}
      >
        {providerKinds.map((type) => (
          <button
            type="button"
            key={type}
            data-tone={providerTones[type]}
            aria-pressed={kind === type}
            disabled={!active.some((provider) => provider.kind === type)}
            onClick={() => {
              if (type === kind) return;
              setKind(type);
              setChosen('');
              setQuery('');
            }}
          >
            {c.t(type)}
          </button>
        ))}
      </div>
      {(kind === 'bank' || available.length > 8) && (
        <Field label={c.l('providerSearch')}>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
      )}
      {visible.length ? (
        <div className="provider-picker">
          {visible.map((provider) => (
            <label className="provider-choice" key={provider.id}>
              <input
                type="radio"
                name="provider"
                value={provider.id}
                checked={chosen === provider.id}
                onChange={() => setChosen(provider.id)}
                required
              />
              <WalletProviderMark provider={provider} />
              <span>{catalogName(provider, locale)}</span>
            </label>
          ))}
        </div>
      ) : (
        <p className="live-empty">{c.l('noProviders')}</p>
      )}
    </fieldset>
  );
}

const paisaToTaka = (paisa: string) => {
  const value = BigInt(paisa);
  const sign = value < 0n ? '-' : '';
  const abs = value < 0n ? -value : value;
  const cents = abs % 100n;
  return (
    sign +
    String(abs / 100n) +
    (cents ? '.' + String(cents).padStart(2, '0') : '')
  );
};

/**
 * One wallet's settings: its name, which bank or mobile service it is, the
 * card or number, and the opening balance, all fixable at any time.
 */
function WalletSettings({
  w,
  c,
  locale,
  send,
  wallet,
  onBack,
}: FinanceProps & { wallet: Wallet; onBack: () => void }) {
  const [chosen, setChosen] = useState(wallet.provider_id ?? '');
  const provider = w.providers.find((item) => item.id === chosen);
  const saved = w.providers.find((item) => item.id === wallet.provider_id);
  const opening = wallet.opening ?? '0';
  const openingDate = wallet.opening_date ?? today();
  return (
    <div className="tf-wallet-settings">
      <button type="button" className="tf-back" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" />
        {c.l('allWallets')}
      </button>
      <div className="tf-settings-head">
        <div className="tf-wallets tf-settings-card">
          <WalletCard
            wallet={wallet}
            provider={saved}
            locale={locale}
            amount={displayMoney(wallet.balance, locale, w.decimals)}
          />
        </div>
        <div>
          <h2>{c.l('walletSettings')}</h2>
          <p>{c.l('walletSettingsHint')}</p>
        </div>
      </div>
      <Form
        c={c}
        button={c.l('saveChanges')}
        disabled={!chosen}
        submit={async (form) => {
          await send('/api/v1/workspace', {
            type: 'walletDetails',
            id: wallet.id,
            name: value(form, 'name'),
            ...(chosen !== wallet.provider_id ? { provider: chosen } : {}),
            ...walletIdentifier(form),
          });
          const nextOpening = amount(form.get('opening'), true);
          const nextDate = value(form, 'openingDate') || openingDate;
          if (
            nextOpening !== opening ||
            (opening !== '0' && nextDate !== openingDate)
          )
            await send(
              '/api/v1/ledger',
              {
                type: 'opening',
                wallet: wallet.id,
                opening: nextOpening,
                date: nextDate,
              },
              crypto.randomUUID(),
            );
        }}
      >
        <section className="tf-settings-block">
          <h3>{c.l('nameAndProvider')}</h3>
          <Input name="name" label={c.t('walletName')} value={wallet.name} />
          <ProviderPicker
            w={w}
            c={c}
            locale={locale}
            chosen={chosen}
            setChosen={setChosen}
          />
          <WalletIdentifier
            key={chosen}
            kind={provider?.kind}
            code={provider?.code}
            c={c}
            wallet={wallet}
          />
        </section>
        <section className="tf-settings-block">
          <h3>{c.t('openingBalance')}</h3>
          <p className="tf-muted">{c.l('openingHint')}</p>
          <div className="form-columns">
            <Input
              name="opening"
              label={c.t('openingBalance')}
              value={paisaToTaka(opening)}
            />
            <Input
              name="openingDate"
              label={c.t('date')}
              type="date"
              value={openingDate}
            />
          </div>
        </section>
      </Form>
      {(wallet.archived || wallet.balance === '0') && (
        <section className="tf-settings-block tf-settings-danger">
          <h3>{c.t(wallet.archived ? 'restore' : 'archive')}</h3>
          <p className="tf-muted">{c.l('archiveHint')}</p>
          <Form
            c={c}
            tone="secondary"
            button={c.t(wallet.archived ? 'restore' : 'archive')}
            submit={() =>
              send('/api/v1/workspace', {
                type: 'archiveWallet',
                id: wallet.id,
                archived: !wallet.archived,
              })
            }
          />
        </section>
      )}
    </div>
  );
}

export function Wallets(props: FinanceProps & { openId?: string }) {
  const { w, c, locale, send } = props;
  const active = w.providers.filter((provider) => provider.active !== false);
  const initialProvider =
    active.find((provider) => provider.kind === 'cash') ?? active[0];
  const [chosen, setChosen] = useState(initialProvider?.id ?? '');
  const [openId, setOpenId] = useState<string | null>(props.openId ?? null);
  const [walletDraft, setWalletDraft] = useState(0);
  const selected = active.find((provider) => provider.id === chosen);
  const open = w.wallets.find((wallet) => wallet.id === openId);
  if (open)
    return (
      <WalletSettings
        {...props}
        key={open.id}
        wallet={open}
        onBack={() => setOpenId(null)}
      />
    );

  return (
    <>
      <div className="tf-page-summary">
        <div>
          <span>{c.l('inHand')}</span>
          <strong>
            {displayMoney(
              w.wallets
                .filter((x) => !x.archived)
                .reduce((sum, x) => sum + BigInt(x.balance), 0n),
              locale,
              w.decimals,
            )}
          </strong>
        </div>
        <small>
          {new Intl.NumberFormat(locale).format(
            w.wallets.filter((x) => !x.archived).length,
          )}{' '}
          {c.b('wallets')}
        </small>
      </div>
      {w.wallets.length ? (
        <div className="wallet-grid tf-wallets">
          {w.wallets.map((wallet) => (
            <WalletCard
              key={wallet.id}
              wallet={wallet}
              provider={w.providers.find(
                (item) => item.id === wallet.provider_id,
              )}
              locale={locale}
              amount={displayMoney(wallet.balance, locale, w.decimals)}
            >
              {wallet.archived && (
                <small className="tf-wallet-flag">{c.t('archived')}</small>
              )}
              <div className="wallet-card-actions">
                <button
                  type="button"
                  aria-label={`${c.l('walletSettings')}: ${wallet.name}`}
                  onClick={() => setOpenId(wallet.id)}
                >
                  <GearSix size={16} aria-hidden="true" />
                  {c.l('settingsShort')}
                </button>
              </div>
            </WalletCard>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={WalletIcon}
          title={c.l('noWalletsYet')}
          text={c.l('noWalletsHint')}
        />
      )}
      <h2 className="tf-h2">{c.t('createWallet')}</h2>
      <Form
        c={c}
        disabled={!selected}
        submit={async (form) => {
          await send('/api/v1/ledger', {
            type: 'wallet',
            provider: value(form, 'provider'),
            name: value(form, 'name'),
            opening: amount(form.get('amount'), true),
            date: value(form, 'date'),
            ...walletIdentifier(form),
          });
          setWalletDraft((draft) => draft + 1);
        }}
      >
        <ProviderPicker
          w={w}
          c={c}
          locale={locale}
          chosen={chosen}
          setChosen={setChosen}
        />
        <div className="form-columns" key={walletDraft}>
          <Input name="name" label={c.t('walletName')} />
          <WalletIdentifier
            key={selected?.id}
            kind={selected?.kind}
            code={selected?.code}
            c={c}
          />
          <Input name="amount" label={c.t('openingBalance')} value="0" />
          <Input name="date" label={c.t('date')} type="date" value={today()} />
        </div>
      </Form>
    </>
  );
}
const intents = [
  'expense',
  'income',
  'transfer',
  'adjustment',
  'lend',
  'borrow',
  'collect',
  'repay',
] as const;
export type Intent = (typeof intents)[number];
export function intentName(c: Copy, key: string) {
  if (key === 'income' || key === 'expense') return c.t(key);
  if (key === 'transfer') return c.b('transfer');
  if (
    [
      ...intents,
      'opening_balance',
      'reversal',
      'receivable',
      'payable',
    ].includes(key)
  )
    return c.l(key as 'lend');
  return key;
}
export function Entry({
  w,
  c,
  locale,
  send,
  user,
  correcting,
  cancel,
  start,
}: {
  correcting?: EventRow;
  cancel?: () => void;
  start?: Intent;
} & FinanceProps) {
  const [intent, setIntent] = useState<Intent>(start ?? 'expense');
  const [add, setAdd] = useState<'category' | 'incomeSource' | null>(null);
  const [draftStatus, setDraftStatus] = useState('');
  const [editor, setEditor] = useState<Record<string, string>>({
    date: today(),
  });
  const [key, setKey] = useState(() => crypto.randomUUID());
  const storageKey = 'takaflow.draft.' + user;
  const ownWallets = walletOptions(w.wallets);
  const categories = w.categories
    .filter((x) => x.kind === intent)
    .map((x) => ({ ...x, name: catalogName(x, locale) }));
  const change = (name: string, v: string) => {
    setEditor((current) => ({ ...current, [name]: v }));
    setKey(crypto.randomUUID());
  };
  const field = (
    name: string,
    label: string,
    type = 'text',
    required = true,
  ) => (
    <Field label={label}>
      <input
        name={name}
        required={required}
        type={type}
        value={editor[name] ?? ''}
        inputMode={name === 'amount' ? 'decimal' : undefined}
        placeholder={
          name === 'amount'
            ? new Intl.NumberFormat(locale).format(0)
            : undefined
        }
        onChange={(e) => change(name, e.target.value)}
      />
    </Field>
  );
  const select = (
    name: string,
    label: string,
    items: { name: string; id: string }[],
    required = true,
  ) => (
    <Field label={label}>
      <select
        name={name}
        value={editor[name] ?? ''}
        required={required}
        onChange={(e) => change(name, e.target.value)}
      >
        <option value="">—</option>
        <Options items={items} />
      </select>
    </Field>
  );
  async function submit(f: FormData) {
    const posted = {
      intent,
      wallet: value(f, 'wallet'),
      amount: amount(f.get('amount'), intent === 'adjustment'),
      date: value(f, 'date'),
      note: value(f, 'note'),
      ...(['income', 'expense'].includes(intent)
        ? { category: value(f, 'category') }
        : {}),
      ...(intent === 'income' && value(f, 'source')
        ? { source: value(f, 'source') }
        : {}),
      ...(intent === 'transfer'
        ? { destination: value(f, 'destination') }
        : {}),
      ...(['lend', 'borrow'].includes(intent)
        ? { counterparty: value(f, 'counterparty') }
        : {}),
      ...(['collect', 'repay'].includes(intent)
        ? { debt: value(f, 'debt') }
        : {}),
    };
    const schedule = value(f, 'schedule');
    if (schedule && !correcting) {
      const { intent, wallet, amount, category, note, date } = posted;
      await send(
        '/api/v1/workspace',
        {
          type: 'recurring',
          name: value(f, 'scheduleName'),
          date,
          cadence: schedule,
          draft: { intent, wallet, amount, category, note },
        },
        key,
      );
    } else {
      const items = correcting
        ? [
            {
              intent: 'reverse',
              event: correcting.id,
              date: posted.date,
              note: value(f, 'reason'),
            },
            posted,
          ]
        : [posted];
      await send('/api/v1/ledger', { type: 'entries', items }, key);
    }
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setKey(crypto.randomUUID());
    setEditor({ date: today() });
    cancel?.();
  }
  return (
    <>
      <h2 className="tf-h2">
        {correcting ? c.l('correct') : c.t('manualEntry')}
      </h2>
      <Form c={c} submit={submit}>
        <div className="tf-intents" role="radiogroup" aria-label={c.l('kinds')}>
          {intents.map((i) => (
            <button
              type="button"
              key={i}
              role="radio"
              data-kind={i}
              aria-checked={intent === i}
              onClick={() => {
                setIntent(i);
                change('category', '');
              }}
            >
              {intentName(c, i)}
            </button>
          ))}
        </div>
        <div className="tf-amount-field">{field('amount', c.t('amount'))}</div>
        <div className="tf-grid-2">
          {select('wallet', c.t('wallet'), ownWallets)}
          {['income', 'expense'].includes(intent) && (
            <>
              {select('category', c.t('category'), categories)}
              <button
                type="button"
                className="tf-link"
                onClick={() => setAdd('category')}
              >
                {c.t('addCategory')}
              </button>
            </>
          )}
          {intent === 'income' && (
            <>
              {select('source', c.t('incomeSource'), w.sources, false)}
              <button
                type="button"
                className="tf-link"
                onClick={() => setAdd('incomeSource')}
              >
                {c.t('addSource')}
              </button>
            </>
          )}
          {intent === 'transfer' &&
            select('destination', c.b('destination'), ownWallets)}
          {['lend', 'borrow'].includes(intent) &&
            field('counterparty', c.l('counterparty'))}
          {['collect', 'repay'].includes(intent) &&
            select(
              'debt',
              c.b('loans'),
              w.debts.filter(
                (x) =>
                  x.kind ===
                    (intent === 'collect' ? 'receivable' : 'payable') &&
                  x.balance !== '0',
              ),
            )}
          {field('date', c.t('date'), 'date')}
          {field('note', c.t('note'), 'text', false)}
        </div>
        {correcting
          ? field('reason', c.l('reason'))
          : ['income', 'expense'].includes(intent) && (
              <>
                <Field label={c.l('cadence')}>
                  <select
                    name="schedule"
                    value={editor.schedule ?? ''}
                    onChange={(e) => change('schedule', e.target.value)}
                  >
                    <option value="">—</option>
                    <option value="weekly">{c.l('weekly')}</option>
                    <option value="monthly">{c.l('monthly')}</option>
                  </select>
                </Field>
                {editor.schedule && field('scheduleName', c.l('name'))}
              </>
            )}
        {!correcting && (
          <div className="actions tf-draft-actions">
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(
                    storageKey,
                    JSON.stringify({ editor, intent, key }),
                  );
                  setDraftStatus(c.l('offlineSaved'));
                } catch {
                  setDraftStatus(c.l('unavailable'));
                }
              }}
            >
              {c.l('offlineSave')}
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  const raw = localStorage.getItem(storageKey);
                  if (!raw) {
                    setDraftStatus(c.l('noRecords'));
                    return;
                  }
                  const saved = JSON.parse(raw);
                  setEditor(saved.editor);
                  setIntent(saved.intent);
                  setKey(saved.key);
                  setDraftStatus('');
                } catch {
                  setDraftStatus(c.l('unavailable'));
                }
              }}
            >
              {c.l('offlineRestore')}
            </button>
          </div>
        )}
        {draftStatus && <Notice>{draftStatus}</Notice>}
      </Form>
      {add && (
        <Modal
          title={c.t(add === 'category' ? 'addCategory' : 'addSource')}
          t={c.t}
          onClose={() => setAdd(null)}
        >
          <Form
            c={c}
            submit={async (f) => {
              const result = (await send('/api/v1/workspace', {
                type: add,
                name: value(f, 'name'),
                ...(add === 'category' ? { kind: intent } : {}),
              })) as { id: string };
              change(add === 'category' ? 'category' : 'source', result.id);
              setAdd(null);
            }}
          >
            <Input name="name" label={c.l('name')} />
          </Form>
        </Modal>
      )}
    </>
  );
}
export function CatalogEditor({ w, c, locale, send }: FinanceProps) {
  return (
    <div className="tf-catalog">
      <section>
        <h2 className="tf-h2">{c.t('categories')}</h2>
        <Form
          c={c}
          submit={(f) =>
            send('/api/v1/workspace', {
              type: 'category',
              name: value(f, 'name'),
              kind: value(f, 'kind'),
            })
          }
        >
          <Input name="name" label={c.l('name')} />
          <Field label={c.t('kind')}>
            <select name="kind">
              <option value="expense">{c.t('expense')}</option>
              <option value="income">{c.t('income')}</option>
            </select>
          </Field>
        </Form>
        <ul className="tf-tags">
          {w.categories.map((x) => (
            <li key={x.id} data-kind={x.kind}>
              <TopicIcon
                text={[catalogName(x, locale), x.name_en ?? ''].join(' ')}
                intent={x.kind}
              />
              <span>{catalogName(x, locale)}</span>
              <small>{c.t(x.kind)}</small>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="tf-h2">{c.t('incomeSources')}</h2>
        <Form
          c={c}
          submit={(f) =>
            send('/api/v1/workspace', {
              type: 'incomeSource',
              name: value(f, 'name'),
            })
          }
        >
          <Input name="name" label={c.t('sourceName')} />
        </Form>
        <ul className="tf-tags">
          {w.sources.map((x) => (
            <li key={x.id} data-kind="income">
              <TopicIcon text={x.name} intent="income" />
              <span>{x.name}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
export function History(p: FinanceProps) {
  const { w, c, locale, send } = p;
  const [search, setSearch] = useState('');
  const [intent, setIntent] = useState('');
  const [selected, setSelected] = useState<EventRow | null>(null);
  const [loaded, setLoaded] = useState<EventRow[] | null>(null);
  const [filters, setFilters] = useState<{
    query: string;
    intent: string;
    from: string;
    to: string;
  }>({ query: '', intent: '', from: '', to: '' });
  const [more, setMore] = useState(true);
  const [historyError, setHistoryError] = useState('');
  async function load(filter: typeof filters, cursor?: EventRow) {
    const params = new URLSearchParams({ limit: '30' });
    for (const [key, v] of Object.entries(filter)) if (v) params.set(key, v);
    if (cursor) {
      params.set('beforeDate', cursor.date);
      params.set('beforeId', cursor.id);
    }
    const result = await request<EventRow[]>(
      p.token,
      '/api/v1/transactions?' + params,
    );
    setLoaded(
      cursor
        ? (current) => [...(current ?? w.transactions), ...result]
        : result,
    );
    setMore(result.length === 30);
    setFilters(filter);
  }
  const [correct, setCorrect] = useState(false);
  if (selected && correct)
    return (
      <>
        <button onClick={() => setCorrect(false)}>{c.t('cancel')}</button>
        <Entry
          {...p}
          key={selected.id}
          correcting={selected}
          cancel={() => {
            setSelected(null);
            setLoaded(null);
            setMore(true);
          }}
        />
      </>
    );
  const list = (loaded ?? w.transactions).filter(
    (x) =>
      (!intent || x.intent === intent) &&
      [x.note, intentName(c, x.intent), x.date].some((s) =>
        s.toLowerCase().includes(search.toLowerCase()),
      ),
  );
  const days = list.reduce<{ date: string; rows: EventRow[] }[]>(
    (groups, x) => {
      const last = groups.at(-1);
      if (last?.date === x.date) last.rows.push(x);
      else groups.push({ date: x.date, rows: [x] });
      return groups;
    },
    [],
  );
  return (
    <>
      <div className="tf-ledger-tools">
        <label className="tf-search">
          <MagnifyingGlass size={20} aria-hidden="true" />
          <input
            type="search"
            aria-label={c.b('search')}
            placeholder={c.b('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="tf-chips" role="group" aria-label={c.t('kind')}>
          {['', 'expense', 'income', 'transfer', 'lend', 'borrow'].map((i) => (
            <button
              type="button"
              key={i || 'all'}
              aria-pressed={intent === i}
              onClick={() => setIntent(i)}
            >
              {i ? intentName(c, i) : c.l('allTypes')}
            </button>
          ))}
        </div>
      </div>
      <details className="tf-filters">
        <summary>{c.l('searchFilter')}</summary>
        <Form
          c={c}
          button={c.l('applyFilters')}
          submit={(f) =>
            load({
              query: search,
              intent,
              from: value(f, 'from'),
              to: value(f, 'to'),
            })
          }
        >
          <div className="form-columns">
            <Input
              type="date"
              name="from"
              label={c.l('from')}
              required={false}
            />
            <Input type="date" name="to" label={c.l('to')} required={false} />
          </div>
        </Form>
      </details>
      {!list.length && (
        <EmptyState
          icon={BookOpenText}
          title={c.l('emptyLedger')}
          text={c.l('emptyLedgerHint')}
        />
      )}
      <div className="transaction-list tf-days">
        {days.map((day) => (
          <section key={day.date} className="tf-day">
            <h2>
              <span>{formatBusinessDate(day.date, locale)}</span>
              <small>
                {displayMoney(
                  day.rows
                    .filter((x) => x.intent === 'expense')
                    .reduce(
                      (sum, x) => sum + BigInt(x.amount.replace(/^-/, '')),
                      0n,
                    ),
                  locale,
                  w.decimals,
                )}
              </small>
            </h2>
            <div className="tf-list">
              {day.rows.map((x) => {
                const name = x.note || intentName(c, x.intent);
                const income =
                  x.intent === 'income' && !x.amount.startsWith('-');
                return (
                  <button
                    key={x.id}
                    className="transaction-row tf-row"
                    onClick={() => setSelected(x)}
                  >
                    <TopicIcon text={name} intent={x.intent} />
                    <span className="row-description tf-row-text">
                      <strong>{name}</strong>
                      <small>{intentName(c, x.intent)}</small>
                    </span>
                    <strong className="tf-row-amount" data-positive={income}>
                      {income ? '+' : x.intent === 'transfer' ? '' : '−'}
                      {displayMoney(
                        x.amount.replace(/^-/, ''),
                        locale,
                        w.decimals,
                      )}
                    </strong>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {more && (loaded ?? w.transactions).length > 0 && (
        <button
          onClick={() => {
            setHistoryError('');
            void load(filters, (loaded ?? w.transactions).at(-1)).catch((e) =>
              setHistoryError(localError(e, c)),
            );
          }}
        >
          {c.l('loadMore')}
        </button>
      )}
      {historyError && <Notice kind="error">{historyError}</Notice>}
      {selected && (
        <section className="panel">
          <h2>
            {intentName(c, selected.intent)} ·{' '}
            {displayMoney(selected.amount, locale, w.decimals)}
          </h2>
          <p>{selected.note}</p>
          {selected.intent !== 'reversal' &&
            !selected.reversed &&
            !w.transactions.some((x) => x.reverses_id === selected.id) && (
              <>
                <button onClick={() => setCorrect(true)}>
                  {c.l('correct')}
                </button>
                <Form
                  c={c}
                  button={c.l('reverse')}
                  submit={async (f) => {
                    await send('/api/v1/ledger', {
                      type: 'entries',
                      items: [
                        {
                          intent: 'reverse',
                          event: selected.id,
                          date: value(f, 'date'),
                          note: value(f, 'reason'),
                        },
                      ],
                    });
                    setSelected(null);
                    setLoaded(null);
                    setMore(true);
                  }}
                >
                  <Input name="reason" label={c.l('reason')} />
                  <Input
                    name="date"
                    type="date"
                    label={c.t('date')}
                    value={today()}
                  />
                </Form>
              </>
            )}
          <button onClick={() => setSelected(null)}>{c.t('close')}</button>
        </section>
      )}
    </>
  );
}
export function Planning({ w, c, locale, send }: FinanceProps) {
  const [tab, setTab] = useState<
    'budgets' | 'goals' | 'loans' | 'recurring' | 'notifications'
  >('budgets');
  const money = (n: string) => displayMoney(n, locale, w.decimals);
  return (
    <>
      <div className="actions">
        {(
          ['budgets', 'goals', 'loans', 'recurring', 'notifications'] as const
        ).map((k) => (
          <button key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>
            {k === 'recurring' || k === 'notifications' ? c.l(k) : c.b(k)}
          </button>
        ))}
      </div>
      {tab === 'budgets' && (
        <div className="tf-split">
          <div className="tf-split-main">
            {w.budgets.length ? (
              <ul className="tf-card tf-budget-list tf-budget-page">
                {w.budgets.map((x) => (
                  <BudgetRow
                    key={x.id}
                    budget={x}
                    w={w}
                    c={c}
                    locale={locale}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Target}
                title={c.l('setBudget')}
                text={c.l('noBudgetHint')}
              />
            )}
          </div>
          <aside className="tf-split-side">
            <h2 className="tf-h2">{c.l('newItem')}</h2>
            <Form
              c={c}
              submit={(f) =>
                send('/api/v1/workspace', {
                  type: 'budget',
                  category: value(f, 'category'),
                  month: value(f, 'month') + '-01',
                  amount: amount(f.get('amount')),
                })
              }
            >
              <Field label={c.t('category')}>
                <select name="category" required>
                  <Options
                    items={w.categories
                      .filter((x) => x.kind === 'expense')
                      .map((x) => ({ ...x, name: catalogName(x, locale) }))}
                  />
                </select>
              </Field>
              <Input
                name="month"
                label={c.l('month')}
                type="month"
                value={today().slice(0, 7)}
              />
              <Input name="amount" label={c.t('amount')} />
            </Form>
          </aside>
        </div>
      )}
      {tab === 'goals' && (
        <div className="tf-split">
          <div className="tf-split-main tf-goal-grid">
            {w.goals.length ? (
              w.goals.map((x) => {
                const target = BigInt(x.target_paisa);
                const share = target
                  ? Math.min(
                      Number((BigInt(x.allocated_paisa) * 1000n) / target) /
                        1000,
                      1,
                    )
                  : 0;
                return (
                  <section className="tf-card tf-goal" key={x.id}>
                    <div className="tf-goal-top">
                      <h3>{x.name}</h3>
                      <span>
                        {new Intl.NumberFormat(locale, {
                          style: 'percent',
                        }).format(share)}
                      </span>
                    </div>
                    <span className="tf-progress" aria-hidden="true">
                      <i style={{ width: `${Math.max(share * 100, 2)}%` }} />
                    </span>
                    <p>
                      <strong>{money(x.allocated_paisa)}</strong> /{' '}
                      {money(x.target_paisa)}
                    </p>
                    <Form
                      c={c}
                      button={c.l('allocate')}
                      tone="secondary"
                      submit={(f) =>
                        send('/api/v1/workspace', {
                          type: 'allocate',
                          id: x.id,
                          amount: amount(f.get('amount')),
                        })
                      }
                    >
                      <Input name="amount" label={c.t('amount')} />
                    </Form>
                  </section>
                );
              })
            ) : (
              <EmptyState
                icon={Target}
                title={c.b('goals')}
                text={c.l('noRecords')}
              />
            )}
          </div>
          <aside className="tf-split-side">
            <h2 className="tf-h2">{c.l('newItem')}</h2>
            <Form
              c={c}
              submit={(f) =>
                send('/api/v1/workspace', {
                  type: 'goal',
                  name: value(f, 'name'),
                  amount: amount(f.get('amount')),
                })
              }
            >
              <Input name="name" label={c.l('name')} />
              <Input name="amount" label={c.b('target')} />
            </Form>
          </aside>
        </div>
      )}
      {tab === 'loans' &&
        (w.debts.length ? (
          <ul className="tf-list">
            {w.debts.map((x) => (
              <li key={x.id} className="tf-row">
                <TopicIcon text={x.name} intent="lend" />
                <div className="tf-row-text">
                  <strong>{x.name}</strong>
                  <small>{intentName(c, x.kind)}</small>
                </div>
                <strong
                  className="tf-row-amount"
                  data-positive={x.kind === 'receivable' || x.kind === 'lent'}
                >
                  {money(x.balance)}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Target}
            title={c.b('loans')}
            text={c.l('noRecords')}
          />
        ))}
      {tab === 'recurring' &&
        (w.recurring.length ? (
          <ul className="tf-list">
            {w.recurring.map((x) => (
              <li className="tf-row tf-recurring" key={x.id}>
                <TopicIcon text={x.label} intent={x.draft.intent} />
                <div className="tf-row-text">
                  <strong>{x.label}</strong>
                  <small>
                    {formatBusinessDate(x.next_date, locale)} ·{' '}
                    {c.l(x.cadence === 'weekly' ? 'weekly' : 'monthly')}
                  </small>
                </div>
                <strong className="tf-row-amount">
                  {money(x.draft.amount.replace(/^-/, ''))}
                </strong>
                {x.active && (
                  <div className="tf-row-actions">
                    {x.next_date <= today() && (
                      <Form
                        c={c}
                        button={c.l('post')}
                        submit={() =>
                          send('/api/v1/workspace', {
                            type: 'postRecurring',
                            id: x.id,
                            date: x.next_date,
                          })
                        }
                      />
                    )}
                    <Form
                      c={c}
                      tone="secondary"
                      button={c.t('archive')}
                      submit={() =>
                        send('/api/v1/workspace', {
                          type: 'stopRecurring',
                          id: x.id,
                        })
                      }
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Target}
            title={c.l('recurring')}
            text={c.l('noRecords')}
          />
        ))}
      {tab === 'notifications' && (
        <ul className="tf-list tf-notes">
          {w.recurring
            .filter((x) => x.active && x.next_date <= today())
            .map((x) => (
              <li key={x.id}>
                {c.l('due')} · {x.label}
              </li>
            ))}
          {w.budgets
            .filter(
              (x) =>
                x.month.startsWith(today().slice(0, 7)) &&
                BigInt(x.spent) >= BigInt(x.limit_paisa),
            )
            .map((x) => (
              <li key={x.id}>
                {c.l('budgetAlert')} ·{' '}
                {catalogName(
                  w.categories.find((k) => k.id === x.category_id) ?? {},
                  locale,
                )}
              </li>
            ))}
        </ul>
      )}
    </>
  );
}
export function Reports({ w, c, locale, token }: FinanceProps) {
  const [totals, setTotals] = useState(w.monthly);
  const [breakdown, setBreakdown] = useState<
    {
      id: string;
      name: string;
      name_en?: string;
      name_bn?: string;
      total: string;
    }[]
  >([]);
  const [range, setRange] = useState({
    from: today().slice(0, 7) + '-01',
    to: today(),
  });
  useEffect(() => {
    let active = true;
    void request<typeof breakdown>(
      token,
      '/api/v1/breakdown?' + new URLSearchParams(range),
    ).then(
      (rows) => {
        if (active) setBreakdown(rows);
      },
      (e) => {
        if (active) setMessage(localError(e, c));
      },
    );
    return () => {
      active = false;
    };
  }, [token, range]);
  const [observation, setObservation] = useState('');
  const [message, setMessage] = useState('');
  async function download() {
    try {
      const rows = await request<Record<string, string>[]>(
        token,
        '/api/v1/export',
      );
      const columns = ['id', 'date', 'intent', 'account', 'amount', 'note'];
      const csv = [
        columns.join(','),
        ...rows.map((row) =>
          columns
            .map((key) => {
              const text = String(row[key] ?? '');
              const safe =
                key !== 'amount' && /^[\s]*[=+@-]|^[\t\r\n]/.test(text)
                  ? "'" + text
                  : text;
              return '"' + safe.replaceAll('"', '""') + '"';
            })
            .join(','),
        ),
      ].join('\r\n');
      const url = URL.createObjectURL(
        new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'takaflow-ledger.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setMessage(localError(error, c));
    }
  }
  return (
    <>
      <div className="tf-kpis">
        <section className="tf-kpi" data-kind="income">
          <span>{c.t('income')}</span>
          <strong>{displayMoney(totals.income, locale, w.decimals)}</strong>
        </section>
        <section className="tf-kpi tf-report-total" data-kind="expense">
          <span>{c.t('expense')}</span>
          <strong>{displayMoney(totals.expense, locale, w.decimals)}</strong>
        </section>
        <section className="tf-kpi" data-kind="net">
          <span>{c.l('net')}</span>
          <strong>
            {displayMoney(
              BigInt(totals.income) - BigInt(totals.expense),
              locale,
              w.decimals,
            )}
          </strong>
        </section>
      </div>
      <details className="tf-filters">
        <summary>{c.l('changePeriod')}</summary>
        <Form
          c={c}
          button={c.l('reportRange')}
          submit={async (f) => {
            const selected = { from: value(f, 'from'), to: value(f, 'to') };
            setTotals(
              await request(
                token,
                '/api/v1/report?' + new URLSearchParams(selected),
              ),
            );
            setRange(selected);
          }}
        >
          <Input
            name="from"
            label={c.l('from')}
            type="date"
            value={today().slice(0, 7) + '-01'}
          />
          <Input name="to" label={c.l('to')} type="date" value={today()} />
        </Form>
      </details>
      <section className="tf-card tf-report-break">
        <div className="tf-section-head">
          <h2>{c.l('spendingByCategory')}</h2>
        </div>
        {breakdown.length === 0 && (
          <EmptyState
            icon={BookOpenText}
            title={c.l('noRecords')}
            text={c.l('emptySpendHint')}
          />
        )}
        {breakdown.length > 0 && (
          <div className="tf-report-chart">
            <Donut
              size={190}
              thickness={24}
              parts={breakdown.map((row, i) => ({
                share: BigInt(totals.expense)
                  ? Number(
                      (BigInt(row.total) * 10000n) / BigInt(totals.expense),
                    ) / 10000
                  : 0,
                color: chartColors[i % chartColors.length] ?? 'var(--c6)',
              }))}
            >
              <small>{c.t('expense')}</small>
              <strong>
                {displayMoney(totals.expense, locale, w.decimals)}
              </strong>
            </Donut>
            <div className="tf-list live-breakdown">
              {breakdown.map((row, i) => {
                const total = BigInt(totals.expense);
                const percent =
                  total > 0n && BigInt(row.total) > 0n
                    ? Number((BigInt(row.total) * 100n) / total)
                    : 0;
                const name = catalogName(row, locale);
                return (
                  <div key={row.id ?? name} className="tf-row tf-break">
                    <TopicIcon
                      text={[name, row.name_en].join(' ')}
                      intent="expense"
                    />
                    <div>
                      <div className="tf-break-top">
                        <strong>{name}</strong>
                        <span>
                          {displayMoney(row.total, locale, w.decimals)}
                          <small>
                            {new Intl.NumberFormat(locale).format(
                              Math.min(100, percent),
                            )}
                            %
                          </small>
                        </span>
                      </div>
                      <span className="tf-progress" aria-hidden="true">
                        <i
                          style={{
                            width: `${Math.max(Math.min(100, percent), 2)}%`,
                            background:
                              chartColors[i % chartColors.length] ??
                              'var(--c6)',
                          }}
                        />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      <div className="actions tf-report-actions">
        <button onClick={() => void download()}>{c.l('download')}</button>
        <button
          onClick={() => {
            setMessage('');
            void request<{ observation: string }>(token, '/api/v1/insight', {
              locale,
            }).then(
              (x) => setObservation(x.observation),
              (e) => setMessage(localError(e, c)),
            );
          }}
        >
          {c.l('insightsConsent')}
        </button>
      </div>
      {observation && (
        <section className="panel">
          <h3>{c.l('generated')}</h3>
          <p>{observation}</p>
        </section>
      )}
      {message && <Notice kind="error">{message}</Notice>}
    </>
  );
}
