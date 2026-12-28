'use client';

import { useEffect, useId, useState } from 'react';
import { zoneName } from '../../../../shared/ui/datetime/dates';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { getProfileCopy } from '../lib/auth-copy';
import { consentSession } from '../lib/consent';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card } from './ui/card';

/** Browser zones grouped by region. The saved zone is added if this browser lists it under another name. */
function zoneGroups(saved: string) {
  const groups = new Map<string, string[]>();
  const zones = new Set(Intl.supportedValuesOf('timeZone').filter(zone => zone.includes('/')));
  if (saved && saved !== 'UTC') zones.add(saved);
  for (const zone of [...zones].sort()) {
    const region = zone.slice(0, zone.indexOf('/'));
    groups.set(region, [...groups.get(region) ?? [], zone]);
  }
  return [...groups];
}

export function TimeZoneSetting() {
  const { locale } = useLanguage();
  const copy = getProfileCopy(locale).timeZone;
  const id = useId();
  const [saved, setSaved] = useState<string | null>(null);
  const [choice, setChoice] = useState('');
  const [state, setState] = useState<'loading' | 'unavailable' | 'ready' | 'saving' | 'saved' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState('loading');
    void (async () => {
      try {
        const session = consentSession();
        await session.bootstrap();
        const { timeZone } = await session.getProfile();
        if (!active) return;
        setSaved(timeZone ?? '');
        setChoice(timeZone ?? '');
        setState('ready');
      } catch {
        if (active) setState('unavailable');
      }
    })();
    return () => { active = false; };
  }, [attempt]);

  async function save() {
    setState('saving');
    try {
      await consentSession().updateTimeZone(choice || null);
      setSaved(choice);
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  return (
    <Card style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>{copy.title}</h2>
        <p id={id + '-help'} style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>{copy.help}</p>
      </div>
      {state === 'unavailable' ? (
        <Alert variant="destructive">
          <span style={{ flex: 1 }}>{copy.loadFailed}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>{copy.retry}</Button>
        </Alert>
      ) : saved === null ? (
        <p role="status" style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{copy.loading}</p>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <select
              className="cf-input"
              style={{ flex: '1 1 220px', width: 'auto', minWidth: 0 }}
              aria-label={copy.title}
              aria-describedby={id + '-help'}
              value={choice}
              disabled={state === 'saving'}
              onChange={event => { setChoice(event.target.value); setState('ready'); }}
            >
              <option value="">{copy.automatic} ({zoneName(new Intl.DateTimeFormat().resolvedOptions().timeZone)})</option>
              <option value="UTC">UTC</option>
              {zoneGroups(saved).map(([region, zones]) => (
                <optgroup key={region} label={region}>
                  {zones.map(zone => <option key={zone} value={zone}>{zone.slice(region.length + 1).replaceAll('_', ' ')}</option>)}
                </optgroup>
              ))}
            </select>
            <Button type="button" onClick={() => void save()} disabled={choice === saved || state === 'saving'}>
              {state === 'saving' ? copy.saving : copy.save}
            </Button>
          </div>
          {state === 'saved' && <Alert variant="success">{copy.saved}</Alert>}
          {state === 'failed' && <Alert variant="destructive">{copy.saveFailed}</Alert>}
        </>
      )}
    </Card>
  );
}
