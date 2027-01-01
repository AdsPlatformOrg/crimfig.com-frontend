'use client';

import type { Locale } from '../../../../shared/ui/localization/locale';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { helpUrl } from '../../../../shared/ui/origins';
import { getAuthEntryCopy } from '../lib/auth-copy';

export function AuthHelpLink({ locale: chosen }: { locale?: Locale }) {
  const { locale } = useLanguage();
  return <p className="auth-entry-help-link"><a href={helpUrl()}>{getAuthEntryCopy(chosen ?? locale).needHelp}</a></p>;
}
