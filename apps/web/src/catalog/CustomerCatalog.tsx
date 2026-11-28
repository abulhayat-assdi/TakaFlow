import { useState, type FormEvent } from 'react';
import { Plus, Tags, Gift, Sparkles, ShieldCheck } from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import {
  Modal,
  Notice,
  Field,
  ProviderMark,
  displayMoney,
} from '../demo/components';
import { errorText, translator, type Translate } from '../demo/locale';
import {
  DEMO_USER_ID,
  DEMO_NOW,
  availableCategories,
  effectivePlan,
  type CategoryKind,
  type Language,
} from '../../../../packages/shared/src/saas/model';
import {
  parseAmount,
  formatBusinessDate,
} from '../../../../packages/shared/src/money';
export function PrivateCategoryEditor({
  kind,
  t,
  onClose,
  onCreated,
}: {
  kind: CategoryKind;
  t: Translate;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { act } = useDemo();
  const [en, setEn] = useState('');
  const [bn, setBn] = useState('');
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const id = crypto.randomUUID();
    const err = act({
      type: 'category.save',
      category: {
        id,
        name: { en, bn },
        kind,
        ownerId: DEMO_USER_ID,
        active: true,
      },
      actor: 'customer',
      userId: DEMO_USER_ID,
    });
    if (err) setError(errorText(err, t));
    else onCreated(id);
  }
  return (
    <Modal title={t('addCategory')} onClose={onClose} t={t}>
      <form className="saas-form" onSubmit={submit}>
        <span className="saas-badge green">
          {t(kind)} · {t('personal')}
        </span>
        {error && <Notice kind="error">{error}</Notice>}
        <Field label={t('englishName')}>
          <input
            required
            maxLength={80}
            value={en}
            onChange={(e) => setEn(e.target.value)}
          />
        </Field>
        <Field label={t('bengaliName')}>
          <input
            required
            maxLength={80}
            value={bn}
            onChange={(e) => setBn(e.target.value)}
          />
        </Field>
        <p>{t('privateCategoryHint')}</p>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="primary">{t('addCategory')}</button>
        </div>
      </form>
    </Modal>
  );
}
export function CustomerCategories({ locale }: { locale: Language }) {
  const { state, act } = useDemo();
  const t = translator(locale);
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <section className="customer-flow">
      <h2>{t('categories')}</h2>
      <div className="admin-toolbar">
        <p>{t('privateCategoryHint')}</p>
        <button className="primary" onClick={() => setAdding(true)}>
          <Plus size={18} />
          {t('addCategory')}
        </button>
      </div>
      <div className="saas-tabs">
        {(['expense', 'income'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {t(k)}
          </button>
        ))}
      </div>
      {message && <Notice>{message}</Notice>}
      <div className="customer-category-list">
        {state.categories
          .filter(
            (c) =>
              c.kind === kind &&
              (c.ownerId === null ? c.active : c.ownerId === DEMO_USER_ID),
          )
          .map((c) => (
            <article className="customer-category-row" key={c.id}>
              <div>
                <Tags size={18} />
                <strong>{c.name[locale]}</strong>
                <span className="saas-badge">
                  {t(c.ownerId ? 'personal' : 'global')}
                </span>
              </div>
              {c.ownerId && (
                <button
                  onClick={() => {
                    const err = act({
                      type: 'category.save',
                      category: { ...c, active: !c.active },
                      actor: 'customer',
                      userId: DEMO_USER_ID,
                    });
                    setMessage(err ? errorText(err, t) : t('saved'));
                  }}
                >
                  {t(c.active ? 'archive' : 'restore')}
                </button>
              )}
            </article>
          ))}
      </div>
      {adding && (
        <PrivateCategoryEditor
          kind={kind}
          t={t}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            setMessage(t('saved'));
          }}
        />
      )}
    </section>
  );
}
export function TransactionComposer({ locale }: { locale: Language }) {
  const { state, act } = useDemo();
  const t = translator(locale);
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState(
    state.wallets.find((w) => w.ownerId === DEMO_USER_ID)?.id ?? '',
  );
  const [sourceId, setSourceId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('2026-11-27');
  const [note, setNote] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [addingSource, setAddingSource] = useState(false);
  const [sourceName, setSourceName] = useState('');
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const categories = availableCategories(state, DEMO_USER_ID, kind);
  const wallets = state.wallets.filter((w) => w.ownerId === DEMO_USER_ID);
  const sources = state.sources.filter((s) => s.ownerId === DEMO_USER_ID);
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      parseAmount(amount);
      formatBusinessDate(date, locale);
      if (
        !categories.some((c) => c.id === categoryId) ||
        !wallets.some((w) => w.id === walletId)
      )
        throw new Error();
      setError('');
      setReview(true);
    } catch {
      setError(t('error.INVALID_FIELDS'));
    }
  }
  function addSource(e: FormEvent) {
    e.preventDefault();
    const err = act({
      type: 'source.add',
      userId: DEMO_USER_ID,
      name: sourceName,
    });
    if (err) setError(errorText(err, t));
    else {
      setAddingSource(false);
      setSourceName('');
      setError('');
    }
  }
  if (review)
    return (
      <section className="customer-flow draft-review">
        <h2>{t('reviewDraft')}</h2>
        <Notice>{t('draftNote')}</Notice>
        <div className="panel">
          <h3>{t(kind)}</h3>
          <dl>
            {[
              [
                t('amount'),
                displayMoney(
                  parseAmount(amount),
                  locale,
                  state.settings.decimals,
                ),
              ],
              [
                t('category'),
                categories.find((c) => c.id === categoryId)?.name[locale] ??
                  '—',
              ],
              [
                t('wallet'),
                wallets.find((w) => w.id === walletId)?.name[locale] ?? '—',
              ],
              [
                t('incomeSource'),
                sources.find((s) => s.id === sourceId)?.name ?? '—',
              ],
              [t('date'), formatBusinessDate(date, locale)],
              [t('note'), note || '—'],
            ]
              .filter(
                ([label]) => kind === 'income' || label !== t('incomeSource'),
              )
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <button onClick={() => setReview(false)}>{t('back')}</button>
        </div>
      </section>
    );
  return (
    <section className="customer-flow">
      <h2>{t('manualEntry')}</h2>
      <p>{t('entryHint')}</p>
      <div className="saas-tabs">
        {(['expense', 'income'] as const).map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              setCategoryId('');
            }}
          >
            {t(k)}
          </button>
        ))}
      </div>
      <form className="saas-form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="form-columns">
          <Field label={t('amount')}>
            <input
              required
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </Field>
          <Field label={t('wallet')}>
            <select
              required
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name[locale]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t('category')}>
          <span className="field-action">
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t('chooseCategory')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name[locale]}
                  {c.ownerId ? ' · ' + t('personal') : ''}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setAddingCategory(true)}>
              <Plus size={16} />
              {t('addCategory')}
            </button>
          </span>
        </Field>
        {kind === 'income' && (
          <Field label={`${t('incomeSource')} · ${t('optional')}`}>
            <span className="field-action">
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                <option value="">{t('optional')}</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => setAddingSource(true)}>
                <Plus size={16} />
                {t('addSource')}
              </button>
            </span>
          </Field>
        )}
        <Field label={t('date')}>
          <input
            required
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label={t('note')}>
          <textarea
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <p>{t('draftNote')}</p>
        <button className="primary">{t('reviewDraft')}</button>
      </form>
      {addingCategory && (
        <PrivateCategoryEditor
          kind={kind}
          t={t}
          onClose={() => setAddingCategory(false)}
          onCreated={(id) => {
            setCategoryId(id);
            setAddingCategory(false);
          }}
        />
      )}
      {addingSource && (
        <Modal
          title={t('addSource')}
          onClose={() => setAddingSource(false)}
          t={t}
        >
          <form className="saas-form" onSubmit={addSource}>
            {error && <Notice kind="error">{error}</Notice>}
            <Field label={t('sourceName')}>
              <input
                required
                maxLength={80}
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
              />
            </Field>
            <button className="primary">{t('addSource')}</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
export function WalletCreator({ locale }: { locale: Language }) {
  const { state, act } = useDemo();
  const t = translator(locale);
  const providers = state.providers.filter((p) => p.active);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? '');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('0');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const openingPaisa = /^[০0](?:\.[০0]{1,2})?$/.test(amount.trim())
        ? '0'
        : parseAmount(amount).toString();
      const err = act({
        type: 'wallet.add',
        userId: DEMO_USER_ID,
        providerId,
        name,
        openingPaisa,
      });
      setError(Boolean(err));
      setMessage(err ? errorText(err, t) : t('saved'));
      if (!err) {
        setName('');
        setAmount('0');
      }
    } catch {
      setError(true);
      setMessage(t('error.INVALID_FIELDS'));
    }
  }
  return (
    <section className="customer-flow">
      <h2>{t('createWallet')}</h2>
      <p>{t('walletHint')}</p>
      <h3>{t('chooseProvider')}</h3>
      <div className="provider-picker">
        {providers.map((p) => (
          <button
            className="provider-choice"
            key={p.id}
            aria-pressed={providerId === p.id}
            onClick={() => {
              setProviderId(p.id);
              setName(p.name[locale]);
            }}
          >
            <ProviderMark provider={p} />
            <span>{p.name[locale]}</span>
          </button>
        ))}
      </div>
      {message && <Notice kind={error ? 'error' : 'success'}>{message}</Notice>}
      <form className="saas-form" onSubmit={submit}>
        <Field label={t('walletName')}>
          <input
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label={t('openingBalance')}>
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <p>{t('demoNote')}</p>
        <button className="primary">
          <Plus size={18} />
          {t('addDemoWallet')}
        </button>
      </form>
    </section>
  );
}
export function MyPlan({ locale }: { locale: Language }) {
  const { state, act } = useDemo();
  const t = translator(locale);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const plan = effectivePlan(state, DEMO_USER_ID);
  const grants = state.grants.filter(
    (g) => g.userId === DEMO_USER_ID && g.expiresAt > DEMO_NOW,
  );
  function redeem(e: FormEvent) {
    e.preventDefault();
    const err = act({ type: 'code.redeem', code, userId: DEMO_USER_ID });
    setError(Boolean(err));
    setMessage(err ? errorText(err, t) : t('grantSuccess'));
  }
  return (
    <section className="customer-flow">
      <h2>{t('myPlan')}</h2>
      <p>{t('myPlanHint')}</p>
      <div className="customer-access">
        <span className="saas-badge green">
          <ShieldCheck size={16} />
          {t('currentPlan')}
        </span>
        <h3>{t(plan)}</h3>
        {grants.map((g) => (
          <p key={g.id}>
            {t('complimentary')} · {t('validUntil')}{' '}
            {formatBusinessDate(g.expiresAt.slice(0, 10), locale)}
          </p>
        ))}
      </div>
      <Notice>{t('limitsNote')}</Notice>
      <form className="saas-form" onSubmit={redeem}>
        <h3>
          <Gift size={20} /> {t('redeemCode')}
        </h3>
        <p>{t('redeemHint')}</p>
        {message && (
          <Notice kind={error ? 'error' : 'success'}>{message}</Notice>
        )}
        <Field label={t('code')}>
          <input
            required
            minLength={6}
            maxLength={32}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </Field>
        <button className="primary">
          <Sparkles size={18} />
          {t('redeem')}
        </button>
      </form>
    </section>
  );
}
