import { useEffect, useState } from 'react';
import { request } from './client';
import { Field, Notice } from '../demo/components';
import { Form, Input, value, amount, intentName } from './Finance';
import { localError, type Copy } from './copy';
import {
  formatMoney,
  type Locale,
} from '../../../../packages/shared/src/money';
import type { Catalog } from './types';

type User = {
  id: string;
  display_name: string;
  contact_email: string;
  email_verified: boolean;
  deletion_requested_at: string | null;
  suspended: boolean;
  created_at: string;
};
type Data = {
  role: string;
  metrics?: { users: number; paid: number; grants: number; cases: number };
  users: User[];
  providers: Catalog[];
  categories: Catalog[];
  plans: {
    plan_code: string;
    price_paisa: string | null;
    published: boolean;
    version: number;
    wallet_cap: number | null;
    ai_enabled: boolean;
  }[];
  codes: {
    id: string;
    suffix: string;
    active: boolean;
    uses: number;
    max_uses: number;
    expires_at: string;
  }[];
  grants: {
    id: string;
    user_id: string;
    expires_at: string;
    code_id: string | null;
  }[];
  cases: {
    id: string;
    user_id: string;
    subject: string;
    message: string;
    resolved: boolean;
  }[];
  audit: {
    id: string;
    action: string;
    actor_id: string;
    target_id: string;
    reason: string;
    created_at: string;
  }[];
  bills: {
    id: string;
    user_id: string;
    amount_paisa: string;
    status: string;
  }[];
  settings?: { version: number; show_whole_decimals: boolean };
};
const sections = [
  'overview',
  'users',
  'providers',
  'categories',
  'plans',
  'codes',
  'subscriptions',
  'support',
  'audit',
  'platform',
] as const;
export function LiveAdmin({
  token,
  c,
  locale,
}: {
  token: string;
  c: Copy;
  locale: Locale;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<(typeof sections)[number]>('overview');
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<User[] | null>(null);
  const [userFilter, setUserFilter] = useState<{
    query: string;
    status: string;
  }>({ query: '', status: '' });
  const [moreUsers, setMoreUsers] = useState(true);
  async function findUsers(filter: typeof userFilter, cursor?: string) {
    const params = new URLSearchParams({ limit: '50' });
    if (filter.query) params.set('query', filter.query);
    if (filter.status) params.set('status', filter.status);
    if (cursor) params.set('cursor', cursor);
    const result = await request<User[]>(
      token,
      '/api/admin/v1/users?' + params,
    );
    setUsers(
      cursor ? (rows) => [...(rows ?? data?.users ?? []), ...result] : result,
    );
    setMoreUsers(result.length === 50);
    setUserFilter(filter);
  }
  const [selected, setSelected] = useState<User | null>(null);
  const [inspection, setInspection] = useState<{
    wallets: { id: string; name: string; balance: string }[];
    events: { id: string; date: string; intent: string }[];
  } | null>(null);
  const [editing, setEditing] = useState<Catalog | null>(null);
  const path = '/api/admin/v1/workspace';
  const refresh = async () => setData(await request<Data>(token, path));
  useEffect(() => {
    let active = true;
    void request<Data>(token, path).then(
      (x) => {
        if (active) setData(x);
      },
      (err) => {
        if (active) setError(err);
      },
    );
    return () => {
      active = false;
    };
  }, [token]);
  async function send<T = unknown>(input: unknown) {
    const result = await request<T>(token, path, input);
    try {
      await refresh();
      setError(null);
    } catch (err) {
      setError(err);
    }
    return result;
  }
  if (!data)
    return error ? (
      <Notice kind="error">{localError(error, c)}</Notice>
    ) : (
      <p>{c.b('loading')}</p>
    );
  const allowed = (section: (typeof sections)[number]) =>
    data.role === 'owner' ||
    (data.role === 'catalog' &&
      ['providers', 'categories'].includes(section)) ||
    (data.role === 'billing' &&
      ['plans', 'codes', 'subscriptions'].includes(section)) ||
    (data.role === 'support' && ['users', 'support'].includes(section)) ||
    section === 'audit';
  const current = allowed(tab) ? tab : sections.find(allowed)!;
  const reason = <Input name="reason" label={c.t('reason')} />;
  async function logoField(f: FormData) {
    if (f.has('removeLogo')) return { logo: null };
    const file = f.get('logo');
    if (!(file instanceof File) || !file.size) return {};
    if (
      file.size > 70000 ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    )
      throw new Error('INVALID_FIELDS');
    const bytes = new Uint8Array(await file.arrayBuffer());
    return {
      logo:
        'data:' +
        file.type +
        ';base64,' +
        btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join('')),
    };
  }
  const catalogRows =
    current === 'providers' ? data.providers : data.categories;
  return (
    <section className="live-admin">
      <h1>{c.t('superAdmin')}</h1>
      {Boolean(error) && <Notice kind="error">{localError(error, c)}</Notice>}
      <nav className="live-admin-nav" aria-label={c.t('navigation')}>
        {sections.filter(allowed).map((s) => (
          <button
            key={s}
            aria-pressed={current === s}
            onClick={() => {
              setTab(s);
              setEditing(null);
              setSelected(null);
              setInspection(null);
            }}
          >
            {c.t(s)}
          </button>
        ))}
      </nav>
      {current === 'overview' && (
        <>
          <div className="admin-kpis">
            {(['users', 'paid', 'grants', 'cases'] as const).map(
              (key, index) => (
                <article key={key} className={`admin-kpi kpi-${index}`}>
                  <div>
                    {c.t(
                      (
                        [
                          'totalUsers',
                          'paidUsers',
                          'complimentary',
                          'openTickets',
                        ] as const
                      )[index]!,
                    )}
                  </div>
                  <strong>
                    {new Intl.NumberFormat(
                      locale === 'bn' ? 'bn-BD' : 'en-BD',
                    ).format(data.metrics?.[key] ?? 0)}
                  </strong>
                </article>
              ),
            )}
          </div>
          <section className="panel">
            <h2>{c.t('recentUsers')}</h2>
            {data.users.slice(0, 5).map((u) => (
              <button
                className="transaction-row"
                key={u.id}
                onClick={() => {
                  setSelected(u);
                  setTab('users');
                }}
              >
                {u.display_name} · {u.contact_email}
              </button>
            ))}
          </section>
        </>
      )}
      {current === 'users' && (
        <>
          <Form
            c={c}
            button={c.l('applyFilters')}
            submit={(f) => findUsers({ query, status: value(f, 'status') })}
          >
            <Field label={c.t('searchUsers')}>
              <input value={query} onChange={(e) => setQuery(e.target.value)} />
            </Field>
            <Field label={c.t('status')}>
              <select name="status">
                <option value="">{c.t('allStatuses')}</option>
                <option value="active">{c.t('active')}</option>
                <option value="suspended">{c.t('suspended')}</option>
              </select>
            </Field>
          </Form>
          <div className="transaction-list">
            {(users ?? data.users).map((u) => (
              <button
                key={u.id}
                className="transaction-row"
                onClick={() => {
                  setSelected(u);
                  setInspection(null);
                }}
              >
                {u.display_name} · {u.contact_email} ·{' '}
                {c.t(u.suspended ? 'suspended' : 'active')}
              </button>
            ))}
          </div>
          {moreUsers && (users ?? data.users).length >= 50 && (
            <button
              onClick={() =>
                void findUsers(
                  userFilter,
                  (users ?? data.users).at(-1)?.id,
                ).catch(setError)
              }
            >
              {c.l('loadMore')}
            </button>
          )}
          {selected && (
            <section className="panel">
              <h2>{selected.display_name || selected.contact_email}</h2>
              <p>{c.t(selected.email_verified ? 'verified' : 'unverified')}</p>
              {selected.deletion_requested_at && (
                <Notice>{c.l('deletionPending')}</Notice>
              )}
              <p>
                {selected.contact_email} · {selected.id} ·{' '}
                {selected.created_at.slice(0, 10)}
              </p>
              <div className="form-columns">
                <Form
                  c={c}
                  button={c.l('recovery')}
                  submit={(f) =>
                    send({
                      type: 'reset',
                      id: selected.id,
                      reason: value(f, 'reason'),
                    })
                  }
                >
                  {reason}
                </Form>
                {data.role === 'owner' && (
                  <>
                    <Form
                      c={c}
                      button={c.t('inspectFinance')}
                      submit={async (f) =>
                        setInspection(
                          await send({
                            type: 'inspect',
                            id: selected.id,
                            reason: value(f, 'reason'),
                          }),
                        )
                      }
                    >
                      {reason}
                    </Form>
                    <Form
                      c={c}
                      button={c.t(
                        selected.suspended ? 'reactivate' : 'suspend',
                      )}
                      submit={async (f) => {
                        await send({
                          type: 'suspend',
                          id: selected.id,
                          suspended: !selected.suspended,
                          reason: value(f, 'reason'),
                        });
                        setSelected({
                          ...selected,
                          suspended: !selected.suspended,
                        });
                      }}
                    >
                      {reason}
                    </Form>
                    <Form
                      c={c}
                      button={c.t('givePro')}
                      submit={(f) =>
                        send({
                          type: 'grant',
                          id: selected.id,
                          days: 30,
                          reason: value(f, 'reason'),
                        })
                      }
                    >
                      {reason}
                    </Form>
                  </>
                )}
              </div>
              {inspection && (
                <section className="panel">
                  <h3>{c.t('financialRead')}</h3>
                  {inspection.wallets.map((w) => (
                    <p key={w.id}>
                      {w.name} · {formatMoney(w.balance, locale)}
                    </p>
                  ))}
                  {inspection.events.map((e) => (
                    <p key={e.id}>
                      {e.date} · {intentName(c, e.intent)}
                    </p>
                  ))}
                </section>
              )}
              <button
                onClick={() => {
                  setSelected(null);
                  setInspection(null);
                }}
              >
                {c.t('close')}
              </button>
            </section>
          )}
        </>
      )}
      {(current === 'providers' || current === 'categories') && (
        <>
          <Form
            key={editing?.id ?? current}
            c={c}
            submit={async (f) => {
              await send({
                type: current === 'providers' ? 'provider' : 'category',
                ...(editing
                  ? { id: editing.id, version: editing.version }
                  : {}),
                code: editing?.code ?? value(f, 'code'),
                en: value(f, 'en'),
                bn: value(f, 'bn'),
                kind: editing?.kind ?? value(f, 'kind'),
                active: f.has('active'),
                ...(current === 'providers' ? await logoField(f) : {}),
              });
              setEditing(null);
            }}
          >
            <Field label={c.l('code')}>
              <input
                required
                name="code"
                pattern="[a-z][a-z0-9_\-]{1,63}"
                defaultValue={editing?.code}
                disabled={!!editing}
              />
            </Field>
            <Input
              name="en"
              label={c.t('englishName')}
              value={editing?.name_en}
            />
            <Input
              name="bn"
              label={c.t('bengaliName')}
              value={editing?.name_bn}
            />
            <Field label={c.t('kind')}>
              <select
                name="kind"
                disabled={!!editing}
                defaultValue={editing?.kind}
              >
                {(current === 'providers'
                  ? (['cash', 'mobile', 'bank'] as const)
                  : (['expense', 'income'] as const)
                ).map((k) => (
                  <option key={k} value={k}>
                    {c.t(k)}
                  </option>
                ))}
              </select>
            </Field>
            {current === 'providers' && (
              <>
                <Field label={c.t('logo')}>
                  <input
                    type="file"
                    name="logo"
                    accept="image/png,image/jpeg,image/webp"
                  />
                </Field>
                {editing?.logo && (
                  <label className="check-row">
                    <input type="checkbox" name="removeLogo" />
                    {c.t('removeLogo')}
                  </label>
                )}
              </>
            )}
            <label className="check-row">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editing?.active ?? true}
              />
              {c.t('active')}
            </label>
          </Form>
          {editing && (
            <button onClick={() => setEditing(null)}>{c.t('cancel')}</button>
          )}
          <div className="catalog-grid">
            {catalogRows.map((x) => (
              <article key={x.id} className="catalog-card">
                {x.logo && (
                  <img
                    className="provider-mark image"
                    src={'data:image/webp;base64,' + x.logo}
                    alt=""
                  />
                )}
                <h3>{locale === 'bn' ? x.name_bn : x.name_en}</h3>
                <p>
                  {x.code} · {c.t(x.active ? 'active' : 'archived')}
                </p>
                <button onClick={() => setEditing(x)}>{c.t('edit')}</button>
              </article>
            ))}
          </div>
        </>
      )}
      {current === 'plans' && (
        <>
          <Notice>{c.t('limitsNote')}</Notice>
          {data.plans.map((x) => (
            <Form
              key={x.plan_code + ':' + x.version}
              c={c}
              submit={(f) =>
                send({
                  type: 'plan',
                  plan: x.plan_code,
                  version: x.version,
                  published: f.has('published'),
                  price:
                    x.plan_code === 'free'
                      ? '0'
                      : value(f, 'amount')
                        ? amount(f.get('amount'), true)
                        : null,
                  walletCap: value(f, 'cap') ? Number(value(f, 'cap')) : null,
                  ai: f.has('ai'),
                  reason: value(f, 'reason'),
                })
              }
            >
              <h3>
                {c.t(x.plan_code === 'free' ? 'free' : 'pro')} · {x.version}
              </h3>
              {x.plan_code === 'pro' && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    name="published"
                    defaultChecked={x.published}
                  />
                  {c.l('publish')}
                </label>
              )}
              {x.plan_code !== 'free' && (
                <Input
                  name="amount"
                  label={c.t('monthlyPrice')}
                  value={
                    x.price_paisa
                      ? (BigInt(x.price_paisa) / 100n).toString() +
                        '.' +
                        (BigInt(x.price_paisa) % 100n)
                          .toString()
                          .padStart(2, '0')
                      : undefined
                  }
                  required={false}
                />
              )}
              <Input
                name="cap"
                type="number"
                label={c.t('walletLimit')}
                value={x.wallet_cap?.toString()}
                required={false}
              />
              <label className="check-row">
                <input
                  type="checkbox"
                  name="ai"
                  defaultChecked={x.ai_enabled}
                />
                {c.t('aiAccess')}
              </label>
              {reason}
            </Form>
          ))}
        </>
      )}
      {current === 'codes' && (
        <>
          <Form
            c={c}
            button={c.t('newCode')}
            submit={(f) =>
              send({
                type: 'code',
                code: value(f, 'code'),
                expiry: new Date(
                  value(f, 'expires') + 'T23:59:59+06:00',
                ).toISOString(),
                days: Number(value(f, 'days')),
                cap: Number(value(f, 'cap')),
                reason: value(f, 'reason'),
              })
            }
          >
            <Input name="code" label={c.l('code')} />
            <Input
              name="days"
              type="number"
              label={c.t('duration')}
              value="30"
            />
            <Input name="cap" type="number" label={c.t('maxUses')} value="10" />
            <Input name="expires" type="date" label={c.t('expires')} />
            {reason}
          </Form>
          {data.codes.map((x) => (
            <section className="panel" key={x.id}>
              <h3>
                …{x.suffix} · {x.uses}/{x.max_uses}
              </h3>
              <p>{x.expires_at.slice(0, 10)}</p>
              {x.active && (
                <Form
                  c={c}
                  button={c.t('revoke')}
                  submit={(f) =>
                    send({
                      type: 'disableCode',
                      id: x.id,
                      reason: value(f, 'reason'),
                    })
                  }
                >
                  {reason}
                </Form>
              )}
            </section>
          ))}
        </>
      )}
      {current === 'subscriptions' && (
        <>
          <h2>{c.l('paymentHistory')}</h2>
          {data.bills.map((x) => (
            <p key={x.id}>
              {x.user_id} · {formatMoney(x.amount_paisa, locale)} ·{' '}
              {x.status === 'paid'
                ? c.t('paid')
                : x.status === 'refunded'
                  ? c.l('refunded')
                  : c.l('pendingPayment')}
            </p>
          ))}
          <h2>{c.t('complimentary')}</h2>
          {data.grants.map((x) => (
            <p key={x.id}>
              {data.users.find((u) => u.id === x.user_id)?.display_name ||
                x.user_id}{' '}
              · {c.t(x.code_id ? 'codeGrant' : 'manualGrant')} ·{' '}
              {x.expires_at.slice(0, 10)}
            </p>
          ))}
        </>
      )}
      {current === 'support' &&
        data.cases.map((x) => (
          <section className="panel" key={x.id}>
            <h3>{x.subject}</h3>
            <p>{x.message}</p>
            <Form
              c={c}
              button={c.t(x.resolved ? 'reopen' : 'resolve')}
              submit={(f) =>
                send({
                  type: 'resolve',
                  id: x.id,
                  resolved: !x.resolved,
                  reason: value(f, 'reason'),
                })
              }
            >
              {reason}
            </Form>
          </section>
        ))}
      {current === 'audit' &&
        data.audit.map((x) => (
          <section className="panel" key={x.id}>
            <strong>
              {x.action} · {x.created_at.slice(0, 10)}
            </strong>
            <p>
              {x.actor_id} · {x.target_id} · {x.reason}
            </p>
          </section>
        ))}
      {current === 'platform' && data.settings && (
        <Form
          key={data.settings.version}
          c={c}
          submit={(f) =>
            send({
              type: 'settings',
              version: data.settings!.version,
              decimals: f.has('decimals'),
              reason: value(f, 'reason'),
            })
          }
        >
          <p>{c.t('bdtOnly')}</p>
          <Notice>{c.t('limitsNote')}</Notice>
          <label className="check-row">
            <input
              type="checkbox"
              name="decimals"
              defaultChecked={data.settings.show_whole_decimals}
            />
            {c.t('decimals')}
          </label>
          {reason}
        </Form>
      )}
    </section>
  );
}
