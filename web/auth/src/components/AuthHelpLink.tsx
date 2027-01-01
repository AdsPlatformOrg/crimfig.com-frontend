'use client';

import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { helpUrl } from '../../../../shared/ui/origins';
import { getAuthEntryCopy } from '../lib/auth-copy';

export function AuthHelpLink() {
  const { locale } = useLanguage();
  return <p className="auth-entry-help-link"><a href={helpUrl()}>{getAuthEntryCopy(locale).needHelp}</a></p>;
}
