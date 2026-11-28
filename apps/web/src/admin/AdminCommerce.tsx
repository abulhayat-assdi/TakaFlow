import { useState, type FormEvent } from 'react';
import {
  Plus,
  Sparkles,
  Wallet,
  ShieldCheck,
  Gift,
  Ticket,
} from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import { Modal, Notice, Field, displayMoney } from '../demo/components';
import { errorText, type Translate } from '../demo/locale';
import {
  DEMO_NOW,
  effectivePlan,
  type Language,
  type Plan,
} from '../../../../packages/shared/src/saas/model';
import {
  parseAmount,
  formatBusinessDate,
} from '../../../../packages/shared/src/money';
export function AdminPlans({ locale, t }: { locale: Language; t: Translate }) {
  const { state } = useDemo();
  const [editing, setEditing] = useState<Plan | null>(null);
  return (
    <>
      <p className="page-description">{t('planHint')}</p>
      <Notice>{t('limitsNote')}</Notice>
      <div className="plan-grid">
        {state.plans.map((plan) => (
          <article
            className={`plan-card ${plan.id === 'pro' ? 'featured' : ''}`}
            key={plan.id}
          >
            <div className="catalog-card-top">
              <span className="provider-mark">
                {plan.id === 'pro' ? <Sparkles /> : <Wallet />}
              </span>
              <span className="saas-badge neutral">{t('notEnforced')}</span>
            </div>
            <h2>{plan.name[locale]}</h2>
            <div className="plan-price">
              {plan.pricePaisa === null
                ? t('notSet')
                : displayMoney(
                    plan.pricePaisa,
                    locale,
                    state.settings.decimals,
                  )}
            </div>
            <p>{t('monthlyPrice')}</p>
            <dl>
              <div>
                <dt>
                  <Sparkles size={17} />
                  {t('aiAccess')}
                </dt>
                <dd>{t(plan.ai ? 'included' : 'excluded')}</dd>
              </div>
              <div>
                <dt>
                  <Wallet size={17} />
                  {t('walletLimit')}
                </dt>
                <dd>
                  {plan.walletLimit === null
                    ? t('unlimited')
                    : new Intl.NumberFormat(locale).format(plan.walletLimit)}
                </dd>
              </div>
            </dl>
            <button
              className={plan.id === 'pro' ? 'primary' : ''}
              onClick={() => setEditing(plan)}
            >
              {t('editPlan')}
            </button>
          </article>
        ))}
      </div>
      {editing && (
        <PlanEditor plan={editing} t={t} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
function PlanEditor({
  plan,
  t,
  onClose,
}: {
  plan: Plan;
  t: Translate;
  onClose: () => void;
}) {
  const { act } = useDemo();
  const [price, setPrice] = useState(
    plan.pricePaisa === null
      ? ''
      : String(BigInt(plan.pricePaisa) / 100n) +
          (BigInt(plan.pricePaisa) % 100n
            ? '.' + String(BigInt(plan.pricePaisa) % 100n).padStart(2, '0')
            : ''),
  );
  const [ai, setAi] = useState(plan.ai);
  const [limit, setLimit] = useState(plan.walletLimit?.toString() ?? '');
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const pricePaisa =
        price.trim() === ''
          ? null
          : price.trim() === '0'
            ? '0'
            : parseAmount(price).toString();
      const err = act({
        type: 'plan.save',
        plan: {
          ...plan,
          pricePaisa,
          ai,
          walletLimit: limit === '' ? null : Number(limit),
        },
      });
      if (err) setError(errorText(err, t));
      else onClose();
    } catch {
      setError(t('error.INVALID_FIELDS'));
    }
  }
  return (
    <Modal title={t('editPlan')} onClose={onClose} t={t}>
      <form className="saas-form" onSubmit={submit}>
        <Notice>{t('limitsNote')}</Notice>
        {error && <Notice kind="error">{error}</Notice>}
        <Field label={t('monthlyPrice')}>
          <input
            inputMode="decimal"
            value={price}
            disabled={plan.id === 'free'}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={t('notSet')}
          />
        </Field>
        <label className="check-row">
          <input
            type="checkbox"
            checked={ai}
            onChange={(e) => setAi(e.target.checked)}
          />
          {t('aiAccess')}
        </label>
        <Field label={t('walletLimit')}>
          <input
            type="number"
            min="1"
            max="10000"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder={t('unlimited')}
          />
        </Field>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="primary">{t('save')}</button>
        </div>
      </form>
    </Modal>
  );
}
export function AdminCodes({
  locale,
  t,
  createInitially = false,
}: {
  locale: Language;
  t: Translate;
  createInitially?: boolean;
}) {
  const { state, act } = useDemo();
  const [creating, setCreating] = useState(createInitially);
  const [message, setMessage] = useState('');
  return (
    <>
      <div className="admin-toolbar">
        <p>{t('codesHint')}</p>
        <button className="primary" onClick={() => setCreating(true)}>
          <Plus size={18} />
          {t('newCode')}
        </button>
      </div>
      {message && <Notice>{message}</Notice>}
      <section className="admin-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'code',
                  'duration',
                  'redemptions',
                  'expires',
                  'status',
                  'actions',
                ].map((k) => (
                  <th key={k}>{t(k as 'code')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.codes.map((code) => {
                const status = !code.active
                  ? 'revoked'
                  : code.expiresAt <= DEMO_NOW
                    ? 'expired'
                    : 'active';
                return (
                  <tr key={code.id}>
                    <td>
                      <div className="code-label">
                        <Ticket size={18} />
                        <code>{code.code}</code>
                      </div>
                      <small>{t('pro')}</small>
                    </td>
                    <td>
                      {new Intl.NumberFormat(locale).format(code.durationDays)}{' '}
                      {t('days')}
                    </td>
                    <td>
                      {new Intl.NumberFormat(locale).format(
                        code.redeemedBy.length,
                      )}{' '}
                      / {new Intl.NumberFormat(locale).format(code.maxUses)}
                    </td>
                    <td>
                      {formatBusinessDate(code.expiresAt.slice(0, 10), locale)}
                    </td>
                    <td>
                      <span
                        className={`saas-badge ${status === 'active' ? 'green' : 'neutral'}`}
                      >
                        {t(status)}
                      </span>
                    </td>
                    <td>
                      <button
                        disabled={!code.active}
                        onClick={() => {
                          const err = act({ type: 'code.revoke', id: code.id });
                          setMessage(err ? errorText(err, t) : t('saved'));
                        }}
                      >
                        {t('revoke')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {state.codes.length === 0 && (
          <p className="empty-state">{t('noCodes')}</p>
        )}
      </section>
      <p className="page-description">{t('validityNote')}</p>
      {creating && (
        <CodeEditor
          t={t}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setMessage(t('saved'));
          }}
        />
      )}
    </>
  );
}
function CodeEditor({
  t,
  onClose,
  onSaved,
}: {
  t: Translate;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { act } = useDemo();
  const [code, setCode] = useState('');
  const [days, setDays] = useState('30');
  const [cap, setCap] = useState('10');
  const [expiry, setExpiry] = useState('2026-12-31');
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const err = act({
      type: 'code.create',
      code,
      expiresAt: expiry + 'T23:59:59.000Z',
      durationDays: Number(days),
      maxUses: Number(cap),
    });
    if (err) setError(errorText(err, t));
    else onSaved();
  }
  return (
    <Modal title={t('newCode')} onClose={onClose} t={t}>
      <form className="saas-form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        <span className="saas-badge green">
          <Gift size={16} />
          {t('complimentary')}
        </span>
        <Field label={t('code')}>
          <input
            required
            minLength={6}
            maxLength={32}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="TAKAFLOW-FRIENDS"
          />
        </Field>
        <div className="form-columns">
          <Field label={t('duration')}>
            <input
              required
              type="number"
              min="1"
              max="366"
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </Field>
          <Field label={t('maxUses')}>
            <input
              required
              type="number"
              min="1"
              max="100000"
              value={cap}
              onChange={(e) => setCap(e.target.value)}
            />
          </Field>
        </div>
        <Field label={t('expires')}>
          <input
            required
            type="date"
            min="2026-11-28"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          />
        </Field>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="primary">{t('newCode')}</button>
        </div>
      </form>
    </Modal>
  );
}
export function AdminSubscriptions({
  locale,
  t,
}: {
  locale: Language;
  t: Translate;
}) {
  const { state } = useDemo();
  const mrr = state.users.reduce(
    (sum, u) => sum + BigInt(u.paidMonthlyPaisa),
    0n,
  );
  return (
    <>
      <p className="page-description">{t('subscriptionHint')}</p>
      <section className="revenue-summary">
        <span className="provider-mark">
          <ShieldCheck />
        </span>
        <div>
          <p>{t('sampleMrr')}</p>
          <strong>{displayMoney(mrr, locale, state.settings.decimals)}</strong>
        </div>
        <p>{t('mrrNote')}</p>
      </section>
      <section className="admin-panel table-scroll">
        <table>
          <thead>
            <tr>
              {(
                ['user', 'plan', 'source', 'validUntil', 'status'] as const
              ).map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.users.map((user) => {
              const grant = state.grants
                .filter((g) => g.userId === user.id && g.expiresAt > DEMO_NOW)
                .sort((a, b) => b.expiresAt.localeCompare(a.expiresAt))[0];
              return (
                <tr key={user.id}>
                  <td>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </td>
                  <td>
                    <span
                      className={`saas-badge ${effectivePlan(state, user.id) === 'pro' ? 'green' : 'neutral'}`}
                    >
                      {t(effectivePlan(state, user.id))}
                    </span>
                  </td>
                  <td>
                    {t(
                      user.planId === 'pro'
                        ? 'recurring'
                        : grant
                          ? grant.source === 'code'
                            ? 'codeGrant'
                            : 'manualGrant'
                          : 'basePlan',
                    )}
                  </td>
                  <td>
                    {grant
                      ? formatBusinessDate(grant.expiresAt.slice(0, 10), locale)
                      : '—'}
                  </td>
                  <td>{t(user.status)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
