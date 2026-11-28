import { useState } from 'react';
import {
  Search,
  ShieldCheck,
  Wallet,
  Gift,
  Mail,
  LockKeyhole,
  Eye,
} from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import {
  Modal,
  Notice,
  Field,
  displayMoney,
  ProviderMark,
} from '../demo/components';
import { errorText, type Translate } from '../demo/locale';
import {
  DEMO_USER_ID,
  effectivePlan,
  type Language,
} from '../../../../packages/shared/src/saas/model';
import baseEn from '../../../../packages/shared/src/i18n/en.json';
import baseBn from '../../../../packages/shared/src/i18n/bn.json';
import { formatBusinessDate } from '../../../../packages/shared/src/money';
export function UsersTable({
  locale,
  t,
  onSelect,
  compact = false,
  search = '',
  status = 'all',
  plan = 'all',
}: {
  locale: Language;
  t: Translate;
  onSelect: (id: string) => void;
  compact?: boolean;
  search?: string;
  status?: string;
  plan?: string;
}) {
  const { state } = useDemo();
  const users = state.users
    .filter(
      (u) =>
        (u.name + ' ' + u.email).toLowerCase().includes(search.toLowerCase()) &&
        (status === 'all' || u.status === status) &&
        (plan === 'all' || effectivePlan(state, u.id) === plan),
    )
    .slice(0, compact ? 4 : 100);
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {(['user', 'plan', 'status', 'joined', 'actions'] as const).map(
              (k) => (
                <th key={k}>{t(k)}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {users.map((user, i) => (
            <tr key={user.id}>
              <td>
                <div className="person-cell">
                  <span className={`avatar avatar-${i % 4}`}>
                    {user.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </span>
                  <span>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </span>
                </div>
              </td>
              <td>
                <span
                  className={`saas-badge ${effectivePlan(state, user.id) === 'pro' ? 'green' : 'neutral'}`}
                >
                  {t(effectivePlan(state, user.id))}
                </span>
              </td>
              <td>
                <span
                  className={`saas-badge ${user.status === 'active' ? 'green' : 'amber'}`}
                >
                  {t(user.status)}
                </span>
              </td>
              <td>{formatBusinessDate(user.joined, locale)}</td>
              <td>
                <button
                  className="table-action"
                  aria-label={`${t('inspect')} ${user.name}`}
                  onClick={() => onSelect(user.id)}
                >
                  <Eye size={17} />
                  {t('inspect')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!users.length && <p className="empty-state">{t('empty')}</p>}
    </div>
  );
}
export function AdminUsers({
  locale,
  t,
  onSelect,
}: {
  locale: Language;
  t: Translate;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [plan, setPlan] = useState('all');
  return (
    <section className="admin-panel">
      <div className="users-filters">
        <label className="search-box">
          <Search size={19} />
          <input
            aria-label={t('searchUsers')}
            placeholder={t('searchUsers')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label={t('status')}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">{t('allStatuses')}</option>
          <option value="active">{t('active')}</option>
          <option value="suspended">{t('suspended')}</option>
        </select>
        <select
          aria-label={t('plan')}
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
        >
          <option value="all">{t('allPlans')}</option>
          <option value="free">{t('free')}</option>
          <option value="pro">{t('pro')}</option>
        </select>
      </div>
      <UsersTable
        locale={locale}
        t={t}
        onSelect={onSelect}
        search={search}
        status={status}
        plan={plan}
      />
    </section>
  );
}
export function UserDetail({
  id,
  locale,
  t,
  onClose,
}: {
  id: string;
  locale: Language;
  t: Translate;
  onClose: () => void;
}) {
  const { state, act } = useDemo();
  const user = state.users.find((u) => u.id === id)!;
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const wallets = state.wallets.filter((w) => w.ownerId === id);
  const categories = state.categories.filter((c) => c.ownerId === id);
  const sources = state.sources.filter((s) => s.ownerId === id);
  function action(
    type: 'user.inspect' | 'user.reset' | 'user.status' | 'grant.add',
  ) {
    const err =
      type === 'grant.add'
        ? act({ type, userId: id, days: 30, reason })
        : type === 'user.status'
          ? act({
              type,
              id,
              status: user.status === 'active' ? 'suspended' : 'active',
              reason,
            })
          : act({ type, id, reason });
    setError(Boolean(err));
    setMessage(
      err
        ? errorText(err, t)
        : t(type === 'user.reset' ? 'resetNote' : 'saved'),
    );
    if (!err && type === 'user.inspect') setInspecting(true);
  }
  return (
    <Modal title={user.name} onClose={onClose} t={t}>
      <div className="profile-summary">
        <span className="avatar">
          {user.name
            .split(' ')
            .map((n) => n[0])
            .join('')}
        </span>
        <div>
          <strong>{user.email}</strong>
          <p>
            {user.id} · {user.city[locale]}
          </p>
        </div>
        <span
          className={`saas-badge ${user.status === 'active' ? 'green' : 'amber'}`}
        >
          {t(user.status)}
        </span>
      </div>
      <dl className="profile-facts">
        <div>
          <dt>{t('joined')}</dt>
          <dd>{formatBusinessDate(user.joined, locale)}</dd>
        </div>
        <div>
          <dt>{t('plan')}</dt>
          <dd>{t(effectivePlan(state, id))}</dd>
        </div>
        <div>
          <dt>{t('status')}</dt>
          <dd>{t(user.verified ? 'verified' : 'unverified')}</dd>
        </div>
      </dl>
      <div className="support-actions">
        <h3>
          <ShieldCheck size={18} />
          {t('accountActions')}
        </h3>
        <Field label={t('reason')}>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t('reasonHint')}
          />
        </Field>
        <div className="profile-buttons">
          <button onClick={() => action('user.inspect')}>
            <Eye size={17} />
            {t('inspectFinance')}
          </button>
          <button onClick={() => action('user.reset')}>
            <Mail size={17} />
            {t('resetPassword')}
          </button>
          <button onClick={() => action('grant.add')}>
            <Gift size={17} />
            {t('givePro')}
          </button>
          <button
            className="danger-outline"
            onClick={() => action('user.status')}
          >
            <LockKeyhole size={17} />
            {t(user.status === 'active' ? 'suspend' : 'reactivate')}
          </button>
        </div>
      </div>
      {message && <Notice kind={error ? 'error' : 'info'}>{message}</Notice>}
      {inspecting && (
        <section className="inspection">
          <h3>
            <LockKeyhole size={18} />
            {t('financialRead')}
          </h3>
          <p>{t('inspectionNote')}</p>
          <p>{t('inspectionExpiry')}</p>
          <div className="inspection-total">
            <Wallet />
            <span>{t('walletBalance')}</span>
            <strong>
              {displayMoney(
                wallets.reduce((n, w) => n + BigInt(w.openingPaisa), 0n),
                locale,
                state.settings.decimals,
              )}
            </strong>
          </div>
          {wallets.map((w) => (
            <div className="inspection-wallet" key={w.id}>
              <ProviderMark
                provider={state.providers.find((p) => p.id === w.providerId)!}
              />
              <span>{w.name[locale]}</span>
              <strong>
                {displayMoney(w.openingPaisa, locale, state.settings.decimals)}
              </strong>
            </div>
          ))}
          {!wallets.length && <p>{t('noWallets')}</p>}
          <p>
            {t('userCategories')}:{' '}
            {categories.map((c) => c.name[locale]).join(', ') || '—'}
          </p>
          <p>
            {t('incomeSources')}: {sources.map((s) => s.name).join(', ') || '—'}
          </p>
          {id === DEMO_USER_ID && (
            <>
              <h3>{t('ledgerSample')}</h3>
              {(
                [
                  { key: 'breakfast', paisa: '-15000' },
                  { key: 'rickshaw', paisa: '-6000' },
                  { key: 'groceries', paisa: '-89000' },
                  { key: 'transport', paisa: '-15000' },
                  { key: 'salary', paisa: '1000000' },
                ] as const
              ).map((row) => (
                <div className="inspection-wallet" key={row.key}>
                  <span>{(locale === 'bn' ? baseBn : baseEn)[row.key]}</span>
                  <strong>
                    {displayMoney(row.paisa, locale, state.settings.decimals)}
                  </strong>
                </div>
              ))}
            </>
          )}
          <p>{t('financialHistoryHint')}</p>
        </section>
      )}
    </Modal>
  );
}
