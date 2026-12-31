import type { Locale } from '../../../../packages/shared/src/money';
import { ProviderLogo } from './brand';
import type { Catalog, Wallet } from './types';

/** Brand colours of the wallets people in Bangladesh use most. */
const brands: Record<string, string> = {
  bkash: 'bkash',
  nagad: 'nagad',
  rocket: 'rocket',
  upay: 'upay',
  dbbl: 'dbbl',
  'dutch-bangla': 'dbbl',
};

export function walletTone(provider?: Pick<Catalog, 'kind' | 'code'>) {
  if (provider && brands[provider.code]) return brands[provider.code];
  return provider?.kind ?? 'cash';
}

export function WalletCard({
  wallet,
  provider,
  locale,
  amount,
  onClick,
  children,
}: {
  wallet: Wallet;
  provider?: Catalog;
  locale: Locale;
  amount: string;
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  const suffix = wallet.card_last_four || wallet.mobile_number?.slice(-4);
  const providerName = provider
    ? (locale === 'bn' ? provider.name_bn : provider.name_en) || ''
    : '';
  const body = (
    <>
      <span className="tf-wallet-top">
        <ProviderLogo provider={provider} size={38} />
        {suffix && <small className="wallet-suffix">•••• {suffix}</small>}
      </span>
      <span className="tf-wallet-name">{wallet.name}</span>
      {providerName && providerName !== wallet.name && (
        <small className="tf-wallet-provider">{providerName}</small>
      )}
      <strong className="tf-wallet-amount">{amount}</strong>
    </>
  );
  if (children)
    return (
      <article className="tf-wallet" data-tone={walletTone(provider)}>
        {body}
        {children}
      </article>
    );
  return (
    <button
      type="button"
      className="tf-wallet"
      data-tone={walletTone(provider)}
      onClick={onClick}
    >
      {body}
    </button>
  );
}
