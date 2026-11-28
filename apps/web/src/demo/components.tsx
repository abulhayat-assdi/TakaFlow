import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  formatMoney,
  type Locale,
} from '../../../../packages/shared/src/money';
import type { Provider } from '../../../../packages/shared/src/saas/model';
import type { Translate } from './locale';
export function Modal({
  title,
  onClose,
  children,
  t,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  t: Translate;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const origin = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      origin?.focus();
    };
  }, []);
  return (
    <dialog
      className="saas-dialog"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-top">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" onClick={onClose} aria-label={t('close')}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ProviderMark({ provider }: { provider: Provider }) {
  return provider.logo ? (
    <img className="provider-mark image" src={provider.logo} alt="" />
  ) : (
    <span
      className={`provider-mark provider-${provider.id}`}
      aria-hidden="true"
    >
      {provider.initials}
    </span>
  );
}
export function displayMoney(
  value: string | bigint,
  locale: Locale,
  decimals = true,
) {
  const formatted = formatMoney(value, locale);
  return !decimals && BigInt(value) % 100n === 0n
    ? formatted.replace(/\.(00|০০)$/, '')
    : formatted;
}
export function Notice({
  children,
  kind = 'info',
}: {
  children: ReactNode;
  kind?: 'info' | 'error' | 'success';
}) {
  return (
    <p
      className={`saas-notice ${kind}`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="saas-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
