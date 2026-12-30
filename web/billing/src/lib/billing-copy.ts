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
    support: 'Support',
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
    support: 'Support',
    help: 'Aide',
    fundWallet: 'Alimenter le portefeuille',
    dismiss: 'Fermer',
  },
  es: {
    wallet: 'Billetera',
    transactions: 'Transacciones',
    payouts: 'Pagos',
    rewards: 'Recompensas',
    paymentMethods: 'Métodos de pago',
    savedCards: 'Tarjetas guardadas',
    subscriptions: 'Suscripciones',
    support: 'Soporte',
    help: 'Ayuda',
    fundWallet: 'Recargar billetera',
    dismiss: 'Cerrar',
  },
};

export function getBillingNavCopy(locale: Locale): BillingNavCopy {
  return BILLING_NAV_COPY[locale] ?? BILLING_NAV_COPY.en;
}
