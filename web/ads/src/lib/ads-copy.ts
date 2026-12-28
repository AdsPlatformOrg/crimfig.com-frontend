import type { Locale } from '../../../../shared/ui/localization/locale';

export type AdsDashboardCopy = {
  title: string;
  adSpend: string;
  impressions: string;
  clicks: string;
  additionalDetails: string;
  remainingBudget: string;
  billedCtr: string;
  unavailable: string;
  billedClicks: string;
  engagementTimeseries: string;
  channelAttribution: string;
  views: string;
};

const EN: AdsDashboardCopy = {
  title: 'Ads Console Dashboard',
  adSpend: 'Ad Spend',
  impressions: 'Impressions',
  clicks: 'Clicks',
  additionalDetails: 'Budget and performance',
  remainingBudget: 'Remaining Campaign Budget',
  billedCtr: 'Billed click rate (CTR)',
  unavailable: 'Unavailable',
  billedClicks: 'billed clicks',
  engagementTimeseries: 'Views over time',
  channelAttribution: 'Where your ads were shown',
  views: 'views',
};

const FR: AdsDashboardCopy = {
  title: 'Tableau de bord Ads Console',
  adSpend: 'Dépenses publicitaires',
  impressions: 'Impressions',
  clicks: 'Clics',
  additionalDetails: 'Budget et performances',
  remainingBudget: 'Budget de campagne restant',
  billedCtr: 'CTR facturé',
  unavailable: 'Indisponible',
  billedClicks: 'clics facturés',
  engagementTimeseries: 'Vues au fil du temps',
  channelAttribution: 'Où vos annonces ont été diffusées',
  views: 'vues',
};

const ES: AdsDashboardCopy = {
  title: 'Panel de Ads Console',
  adSpend: 'Gasto publicitario',
  impressions: 'Impresiones',
  clicks: 'Clics',
  additionalDetails: 'Presupuesto y rendimiento',
  remainingBudget: 'Presupuesto restante de campaña',
  billedCtr: 'CTR facturado',
  unavailable: 'No disponible',
  billedClicks: 'clics facturados',
  engagementTimeseries: 'Visualizaciones a lo largo del tiempo',
  channelAttribution: 'Dónde se mostraron tus anuncios',
  views: 'vistas',
};

const ADS_DASHBOARD_COPY: Partial<Record<Locale, AdsDashboardCopy>> = {
  en: EN,
  fr: FR,
  es: ES,
};

export function getAdsDashboardCopy(locale: Locale): AdsDashboardCopy {
  return ADS_DASHBOARD_COPY[locale] ?? EN;
}
