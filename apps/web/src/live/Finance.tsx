import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  parseAmount,
  formatBusinessDate,
  normalizeDigits,
  type Locale,
} from '../../../../packages/shared/src/money';
import type { Workspace, EventRow } from './types';
import { Field, Notice, Modal, displayMoney } from '../demo/components';
import { localError, type Copy } from './copy';
import { request } from './client';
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
}: {
  c: Copy;
  submit: (data: FormData) => Promise<unknown>;
  children?: ReactNode;
  button?: string;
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
      <button className="primary" disabled={busy}>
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
export function Wallets({ w, c, locale, send }: FinanceProps) {
  return (
    <>
      <div className="wallet-grid">
        {w.wallets.map((x) => (
          <article key={x.id} className="wallet-card">
            {w.providers.find((provider) => provider.id === x.provider_id)
              ?.logo && (
              <img
                className="provider-mark image"
                src={
                  'data:image/webp;base64,' +
                  w.providers.find((provider) => provider.id === x.provider_id)
                    ?.logo
                }
                alt=""
              />
            )}
            <strong>{x.name}</strong>
            <span>{displayMoney(x.balance, locale, w.decimals)}</span>
            {x.archived && <span>{c.t('archived')}</span>}
            {(x.archived || x.balance === '0') && (
              <Form
                c={c}
                button={c.t(x.archived ? 'restore' : 'archive')}
                submit={() =>
                  send('/api/v1/workspace', {
                    type: 'archiveWallet',
                    id: x.id,
                    archived: !x.archived,
                  })
                }
              />
            )}
          </article>
        ))}
      </div>
      <h2>{c.t('createWallet')}</h2>
      <Form
        c={c}
        submit={(f) =>
          send('/api/v1/ledger', {
            type: 'wallet',
            provider: value(f, 'provider'),
            name: value(f, 'name'),
            opening: amount(f.get('amount'), true),
            date: value(f, 'date'),
          })
        }
      >
        <fieldset className="provider-fieldset">
          <legend>{c.t('chooseProvider')}</legend>
          <div className="provider-picker">
            {w.providers.map((provider, index) => (
              <label className="provider-choice" key={provider.id}>
                <input
                  type="radio"
                  name="provider"
                  value={provider.id}
                  defaultChecked={index === 0}
                  required
                />
                {provider.logo && (
                  <img
                    className="provider-mark image"
                    alt=""
                    src={'data:image/webp;base64,' + provider.logo}
                  />
                )}
                <span>{catalogName(provider, locale)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Input name="name" label={c.t('walletName')} />
        <Input name="amount" label={c.t('openingBalance')} value="0" />
        <Input name="date" label={c.t('date')} type="date" value={today()} />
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
type Intent = (typeof intents)[number];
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
}: { correcting?: EventRow; cancel?: () => void } & FinanceProps) {
  const [intent, setIntent] = useState<Intent>('expense');
  const [add, setAdd] = useState<'category' | 'incomeSource' | null>(null);
  const [draftStatus, setDraftStatus] = useState('');
  const [editor, setEditor] = useState<Record<string, string>>({
    date: today(),
  });
  const [key, setKey] = useState(() => crypto.randomUUID());
  const storageKey = 'takaflow.draft.' + user;
  const ownWallets = w.wallets.filter((x) => !x.archived);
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
      <h2>{correcting ? c.l('correct') : c.t('manualEntry')}</h2>
      <Form c={c} submit={submit}>
        <Field label={c.l('kinds')}>
          <select
            value={intent}
            onChange={(e) => {
              setIntent(e.target.value as Intent);
              change('category', '');
            }}
          >
            {intents.map((i) => (
              <option key={i} value={i}>
                {intentName(c, i)}
              </option>
            ))}
          </select>
        </Field>
        {select('wallet', c.t('wallet'), ownWallets)}
        {['income', 'expense'].includes(intent) && (
          <>
            {select('category', c.t('category'), categories)}
            <button type="button" onClick={() => setAdd('category')}>
              {c.t('addCategory')}
            </button>
          </>
        )}
        {intent === 'income' && (
          <>
            {select('source', c.t('incomeSource'), w.sources, false)}
            <button type="button" onClick={() => setAdd('incomeSource')}>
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
                x.kind === (intent === 'collect' ? 'receivable' : 'payable') &&
                x.balance !== '0',
            ),
          )}
        {field('amount', c.t('amount'))}
        {field('date', c.t('date'), 'date')}
        {field('note', c.t('note'), 'text', false)}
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
          <div className="actions">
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
    <div className="form-columns">
      <section>
        <h2>{c.t('categories')}</h2>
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
        <ul>
          {w.categories.map((x) => (
            <li key={x.id}>
              {catalogName(x, locale)} · {c.t(x.kind)}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{c.t('incomeSources')}</h2>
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
        <ul>
          {w.sources.map((x) => (
            <li key={x.id}>{x.name}</li>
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
  return (
    <>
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
          <Field label={c.b('search')}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
          <Field label={c.t('kind')}>
            <select value={intent} onChange={(e) => setIntent(e.target.value)}>
              <option value="">—</option>
              {Array.from(
                new Set([...intents, 'opening_balance', 'reversal']),
              ).map((i) => (
                <option key={i} value={i}>
                  {intentName(c, i)}
                </option>
              ))}
            </select>
          </Field>
          <Input type="date" name="from" label={c.l('from')} required={false} />
          <Input type="date" name="to" label={c.l('to')} required={false} />
        </div>
      </Form>
      {!list.length && <p>{c.l('noRecords')}</p>}
      <div className="transaction-list">
        {list.map((x) => (
          <button
            key={x.id}
            className="transaction-row"
            onClick={() => setSelected(x)}
          >
            <span className="row-description">
              <strong>{intentName(c, x.intent)}</strong>
              <small>
                {formatBusinessDate(x.date, locale)} · {x.note}
              </small>
            </span>
            <strong>{displayMoney(x.amount, locale, w.decimals)}</strong>
          </button>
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
        <>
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
              label={c.t('date')}
              type="month"
              value={today().slice(0, 7)}
            />
            <Input name="amount" label={c.t('amount')} />
          </Form>
          {w.budgets.map((x) => (
            <p key={x.id}>
              {catalogName(
                w.categories.find((k) => k.id === x.category_id) ?? {},
                locale,
              )}{' '}
              · {x.month.slice(0, 7)} · {money(x.spent)} /{' '}
              {money(x.limit_paisa)}
            </p>
          ))}
        </>
      )}
      {tab === 'goals' && (
        <>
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
          {w.goals.map((x) => (
            <section className="panel" key={x.id}>
              <h3>{x.name}</h3>
              <p>
                {money(x.allocated_paisa)} / {money(x.target_paisa)}
              </p>
              <Form
                c={c}
                button={c.l('allocate')}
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
          ))}
        </>
      )}
      {tab === 'loans' &&
        w.debts.map((x) => (
          <p key={x.id}>
            {x.name} · {intentName(c, x.kind)} · {money(x.balance)}
          </p>
        ))}
      {tab === 'recurring' &&
        w.recurring.map((x) => (
          <section className="panel" key={x.id}>
            <h3>{x.label}</h3>
            <p>
              {x.next_date} · {money(x.draft.amount)} ·{' '}
              {c.l(x.cadence === 'weekly' ? 'weekly' : 'monthly')}
            </p>
            {x.active && (
              <>
                <Form
                  c={c}
                  button={c.t('archive')}
                  submit={() =>
                    send('/api/v1/workspace', {
                      type: 'stopRecurring',
                      id: x.id,
                    })
                  }
                />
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
              </>
            )}
          </section>
        ))}
      {tab === 'notifications' && (
        <ul>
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
      <h2>{c.l('insight')}</h2>
      <div className="stats">
        {(['income', 'expense'] as const).map((k) => (
          <article className="stat-card" key={k}>
            <span>{c.t(k)}</span>
            <strong>{displayMoney(totals[k], locale, w.decimals)}</strong>
          </article>
        ))}
      </div>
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
      <section className="panel">
        <h3>{c.l('spendingByCategory')}</h3>
        {breakdown.length === 0 && <p>{c.l('noRecords')}</p>}
        <div className="live-breakdown">
          {breakdown.map((row) => {
            const total = BigInt(totals.expense);
            const percent =
              total > 0n && BigInt(row.total) > 0n
                ? Number((BigInt(row.total) * 100n) / total)
                : 0;
            const name = catalogName(row, locale);
            return (
              <div key={row.id ?? name}>
                <strong>{name}</strong>
                <span>{displayMoney(row.total, locale, w.decimals)}</span>
                <progress
                  max={100}
                  value={Math.min(100, percent)}
                  aria-label={name}
                />
              </div>
            );
          })}
        </div>
      </section>
      <button onClick={() => void download()}>{c.l('download')}</button>
      <div className="actions">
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
