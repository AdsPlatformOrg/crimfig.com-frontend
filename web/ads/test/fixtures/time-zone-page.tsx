import React from 'react';
import { LocalizationProvider } from '../../../../shared/ui/localization/LocalizationProvider';
import { DateTime } from '../../../../shared/ui/datetime/DateTime';
import { TimeZoneSetting } from '../../../auth/src/components/TimeZoneSetting';

/** The Auth setting next to a date, inside the real language provider. */
export default function Page({ getSession }: { getSession: () => never }) {
  return (
    <LocalizationProvider initialLocale="en" availableLocales={['en']} getSession={getSession}>
      <DateTime value="2026-12-28T23:30:05Z" time />
      <TimeZoneSetting />
    </LocalizationProvider>
  );
}
