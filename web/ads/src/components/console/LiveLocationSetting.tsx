'use client';

import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useEffect, useState } from 'react';
import { loadCreationCapabilities } from '../../lib/campaigns-api';
import { LocationTargeting } from './LocationTargeting';

type Mode = 'inherit' | 'global' | 'targeted';
export type CountryTargeting = 'checking' | 'on' | 'off' | 'failed';

/** Whether countries can be chosen now. Only 'on' lets someone choose or change them. */
export function useCountryTargeting(): CountryTargeting {
  const [state, setState] = useState<CountryTargeting>('checking');
  useEffect(() => {
    let active = true;
    loadCreationCapabilities()
      .then(capabilities => { if (active) setState(capabilities.geoTargetingEnabled ? 'on' : 'off'); })
      .catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, []);
  return state;
}

/**
 * The location part of a live save. Saved countries that cannot be changed now are left out, which keeps them as they are.
 * Sending them back would make the API refuse the whole save, including the other settings.
 */
export function locationChange<M extends Mode>(targeting: CountryTargeting, mode: M, locations: string[]): { geoMode?: M; locations?: string[] } {
  if (mode !== 'targeted') return { geoMode: mode, locations: [] };
  return targeting === 'on' ? { geoMode: mode, locations } : {};
}

function hintFor(targeting: CountryTargeting, savedTargeted: boolean) {
  if (targeting === 'on') return undefined;
  if (targeting === 'checking') return 'Checking whether you can choose countries…';
  if (targeting === 'failed') return 'We could not check whether you can choose countries. Reload the page to try again.';
  return savedTargeted
    ? 'Changing countries is not available right now. You can keep the saved countries or switch to all countries.'
    : 'Choosing countries is not available yet.';
}

export function LiveLocationSetting<M extends Mode>({ targeting, modes, mode, onModeChange, savedTargeted, locations, onLocationsChange, disabled }: {
  targeting: CountryTargeting;
  modes: [M, string][];
  mode: M;
  onModeChange: (mode: M) => void;
  /** The saved settings already use chosen countries, so they stay selectable. */
  savedTargeted: boolean;
  locations: string[];
  onLocationsChange: (locations: string[]) => void;
  disabled: boolean;
}) {
  const locked = targeting !== 'on';
  return <>
    <Field label="Locations" hint={hintFor(targeting, savedTargeted)}>
      <Select value={mode} onChange={event => onModeChange(event.target.value as M)}>
        {modes.map(([value, label]) => {
          const unavailable = value === 'targeted' && locked && !savedTargeted;
          return <option key={value} value={value} disabled={unavailable}>{label}{unavailable && targeting === 'off' ? ' (not available yet)' : ''}</option>;
        })}
      </Select>
    </Field>
    {mode === 'targeted' && <LocationTargeting value={locations} onChange={onLocationsChange} disabled={disabled || locked} />}
  </>;
}
