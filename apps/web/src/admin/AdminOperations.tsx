import { useState } from 'react';
import {
  ShieldCheck,
  Globe,
  Plug,
  Eye,
  CheckCircle2,
  Clock3,
} from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import { displayMoney, Notice } from '../demo/components';
import { errorText, type Translate } from '../demo/locale';
import type { Language } from '../../../../packages/shared/src/saas/model';
import { formatBusinessDate } from '../../../../packages/shared/src/money';
import type { TextKey } from '../demo/locale';
export function AdminSupport({
  locale,
  t,
  onSelect,
}: {
  locale: Language;
  t: Translate;
  onSelect: (id: string) => void;
}) {
  const { state, act } = useDemo();
  const [message, setMessage] = useState('');
  return (
    <>
      <p className="page-description">{t('supportHint')}</p>
      {message && <Notice>{message}</Notice>}
      <div className="support-grid">
        {state.tickets.map((ticket) => {
          const user = state.users.find((u) => u.id === ticket.userId)!;
          return (
            <article className="admin-panel support-card" key={ticket.id}>
              <div className="catalog-card-top">
                <span className="case-id">{ticket.id}</span>
                <span
                  className={`saas-badge ${ticket.priority === 'high' ? 'amber' : 'neutral'}`}
                >
                  {t(ticket.priority)}
                </span>
              </div>
              <h2>{t(ticket.topic)}</h2>
              <p>
                {user.name} · {formatBusinessDate(ticket.createdAt, locale)}
              </p>
              <span
                className={`saas-badge ${ticket.status === 'resolved' ? 'green' : 'amber'}`}
              >
                {ticket.status === 'resolved' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <Clock3 size={15} />
                )}{' '}
                {t(ticket.status)}
              </span>
              <div className="catalog-card-actions">
                <button onClick={() => onSelect(user.id)}>
                  <Eye size={17} />
                  {t('inspect')}
                </button>
                <button
                  onClick={() => {
                    const err = act({
                      type: 'ticket.status',
                      id: ticket.id,
                      status: ticket.status === 'open' ? 'resolved' : 'open',
                    });
                    setMessage(err ? errorText(err, t) : t('saved'));
                  }}
                >
                  {t(ticket.status === 'open' ? 'resolve' : 'reopen')}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
export function AuditList({
  locale,
  t,
  compact = false,
}: {
  locale: Language;
  t: Translate;
  compact?: boolean;
}) {
  const { state } = useDemo();
  if (compact)
    return (
      <div className="audit-timeline">
        {state.audits.slice(0, 4).map((a) => (
          <div key={a.id}>
            <span className="timeline-icon">
              <ShieldCheck size={16} />
            </span>
            <div>
              <strong>{t(`action.${a.action}` as TextKey)}</strong>
              <small>
                {a.target} ·{' '}
                {a.actorId === 'operator' || !a.actorId
                  ? t('owner')
                  : state.users.find((u) => u.id === a.actorId)?.name}
              </small>
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <>
      <p className="page-description">{t('auditHint')}</p>
      <section className="admin-panel table-scroll">
        <table>
          <thead>
            <tr>
              {(['action', 'target', 'reason', 'actor', 'time'] as const).map(
                (k) => (
                  <th key={k}>{t(k)}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {state.audits.map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{t(`action.${a.action}` as TextKey)}</strong>
                </td>
                <td>{a.target}</td>
                <td className="reason-cell">
                  {a.reason === 'Local preview change' ||
                  a.action === 'workspace.created'
                    ? t('localOnly')
                    : a.reason}
                </td>
                <td>
                  {a.actorId === 'operator' || !a.actorId
                    ? t('owner')
                    : state.users.find((u) => u.id === a.actorId)?.name}
                </td>
                <td>{formatBusinessDate(a.at.slice(0, 10), locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
export function AdminPlatform({
  locale,
  t,
}: {
  locale: Language;
  t: Translate;
}) {
  const { state, act } = useDemo();
  const [message, setMessage] = useState('');
  return (
    <>
      <p className="page-description">{t('platformHint')}</p>
      {message && <Notice>{message}</Notice>}
      <div className="platform-grid">
        <section className="admin-panel settings-panel">
          <Globe className="settings-icon" />
          <h2>{t('currency')}</h2>
          <div className="currency-lock">
            <strong>{t('bdtOnly')}</strong>
            <span className="saas-badge neutral">BDT</span>
          </div>
          <p>{t('currencyNote')}</p>
          <label className="check-row">
            <input
              type="checkbox"
              checked={state.settings.decimals}
              onChange={(e) => {
                const err = act({
                  type: 'settings.save',
                  decimals: e.target.checked,
                });
                setMessage(err ? errorText(err, t) : t('saved'));
              }}
            />
            {t('decimals')}
          </label>
          <div className="currency-example">
            {displayMoney('1250000', locale, state.settings.decimals)}
          </div>
        </section>
        <section className="admin-panel settings-panel">
          <ShieldCheck className="settings-icon" />
          <h2>{t('security')}</h2>
          <p>{t('securityNote')}</p>
          <div className="currency-lock">
            <strong>{t('enforcement')}</strong>
            <span className="saas-badge amber">{t('observe')}</span>
          </div>
          <p>{t('limitsNote')}</p>
        </section>
        <section className="admin-panel settings-panel wide">
          <Plug className="settings-icon" />
          <h2>{t('connections')}</h2>
          {(['emailService', 'billingService', 'aiService'] as const).map(
            (k) => (
              <div className="connection-row" key={k}>
                <span>{t(k)}</span>
                <span className="saas-badge neutral">{t('notConnected')}</span>
              </div>
            ),
          )}
        </section>
      </div>
    </>
  );
}
