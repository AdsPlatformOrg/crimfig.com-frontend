import type { Locale } from '../../../../shared/ui/localization/locale';

export type BillingNavCopy = {
  wallet: string;
  transactions: string;
  payouts: string;
  rewards: string;
  paymentMethods: string;
  savedCards: string;
  subscriptions: string;
  support: string;
  help: string;
  fundWallet: string;
  dismiss: string;
  /** Shorter words for the phone bar and the narrow menu, where the full ones do not fit. */
  short?: Partial<Record<'wallet' | 'transactions' | 'rewards' | 'paymentMethods', string>>;
};

const BILLING_NAV_COPY: Partial<Record<Locale, BillingNavCopy>> & { en: BillingNavCopy } = {
  en: {
    wallet: 'Wallet',
    transactions: 'Transactions',
    payouts: 'Payouts',
    rewards: 'Rewards',
    paymentMethods: 'Payment methods',
    savedCards: 'Saved cards',
    subscriptions: 'Subscriptions',
    support: 'Help & Support',
    help: 'Help',
    fundWallet: 'Fund Wallet',
    dismiss: 'Dismiss',
  },
  fr: {
    wallet: 'Portefeuille',
    transactions: 'Transactions',
    payouts: 'Paiements',
    rewards: 'Récompenses',
    paymentMethods: 'Moyens de paiement',
    savedCards: 'Cartes enregistrées',
    subscriptions: 'Abonnements',
    support: 'Aide et assistance',
    help: 'Aide',
    fundWallet: 'Alimenter le portefeuille',
    dismiss: 'Fermer',
    short: { wallet: 'Solde', transactions: 'Historique', rewards: 'Points', paymentMethods: 'Cartes' },
  },
  es: {
    wallet: 'Billetera',
    transactions: 'Transacciones',
    payouts: 'Pagos',
    rewards: 'Recompensas',
    paymentMethods: 'Métodos de pago',
    savedCards: 'Tarjetas guardadas',
    subscriptions: 'Suscripciones',
    support: 'Ayuda y soporte',
    help: 'Ayuda',
    fundWallet: 'Recargar billetera',
    dismiss: 'Cerrar',
    short: { wallet: 'Saldo', transactions: 'Historial', rewards: 'Puntos', paymentMethods: 'Tarjetas' },
  },
};

export function getBillingNavCopy(locale: Locale): BillingNavCopy {
  return BILLING_NAV_COPY[locale] ?? BILLING_NAV_COPY.en;
}

const TRANSACTION_LABELS: Record<string, string> = {
  wallet_fund: 'Money added',
  wallet_withdraw: 'Withdrawal',
  ads_spend: 'Ad spend',
  ads_earning: 'Ad earnings',
  rewards_credit: 'Points redeemed',
};

/** Plain words for a transaction type. An unknown type still reads as words. */
export function transactionLabel(type: string): string {
  const words = type.replace(/_/g, ' ');
  return TRANSACTION_LABELS[type] ?? words.charAt(0).toUpperCase() + words.slice(1);
}
