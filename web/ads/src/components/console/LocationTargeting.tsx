'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronRight, Globe2, MapPin, Plus, Search, X } from 'lucide-react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getLocation, loadCountries, loadHierarchy, type GeoPlace } from '../../lib/locations-api';

// Delivery knows a visitor's country, not their state or city, so only these can be targeted.
const BROWSE_SCOPES = ['continent', 'region', 'country'];
const searchable = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

interface LocationTargetingProps {
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function LocationTargeting({ value, onChange, disabled = false, compact = false }: LocationTargetingProps) {
  const [selected, setSelected] = useState<GeoPlace[]>([]);
  const [query, setQuery] = useState('');
  const [countries, setCountries] = useState<GeoPlace[] | null>(null);
  const [error, setError] = useState('');
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseOptions, setBrowseOptions] = useState<GeoPlace[]>([]);
  const [browsePath, setBrowsePath] = useState<GeoPlace[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const valueKey = value.join('|');

  useEffect(() => {
    let active = true;
    const missing = value.filter((id) => !selected.some((place) => place.id === id));
    if (missing.length === 0) return;
    void Promise.all(missing.map((id) => getLocation(id).catch(() => null))).then((places) => {
      if (!active) return;
      const found = places.filter(Boolean) as GeoPlace[];
      setSelected((current) => {
        const byId = new Map(current.map((place) => [place.id, place]));
        for (const place of found) byId.set(place.id, place);
        return value.map((id) => byId.get(id)).filter(Boolean) as GeoPlace[];
      });
    });
    return () => { active = false; };
  }, [valueKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true;
    loadCountries()
      .then((places) => { if (active) setCountries(places); })
      .catch((err) => {
        if (!active) return;
        setCountries([]);
        setError(err instanceof Error ? err.message : 'The country list is unavailable.');
      });
    return () => { active = false; };
  }, []);

  const term = searchable(query);
  const matches = term
    ? (countries ?? [])
      .filter((place) => searchable(place.name).includes(term) || place.countryCode?.toLowerCase() === term)
      .sort((a, b) => Number(searchable(b.name).startsWith(term)) - Number(searchable(a.name).startsWith(term)))
      .slice(0, 6)
    : [];

  function addPlace(place: GeoPlace) {
    if (value.includes(place.id)) return;
    onChange([...value, place.id]);
    setSelected((current) => (current.some((item) => item.id === place.id) ? current : [...current, place]));
  }

  function removePlace(id: string) {
    onChange(value.filter((item) => item !== id));
    setSelected((current) => current.filter((item) => item.id !== id));
  }

  function togglePlace(place: GeoPlace) {
    if (value.includes(place.id)) removePlace(place.id);
    else addPlace(place);
  }

  /** Shows what is inside the last place in `path`, or the continents when it is empty. */
  async function browse(path: GeoPlace[]) {
    setBrowsePath(path);
    setError('');
    setBrowseLoading(true);
    try {
      const places = await loadHierarchy(path[path.length - 1]?.id);
      setBrowseOptions(places.filter((place) => BROWSE_SCOPES.includes(place.scope)));
    } catch (err) {
      setBrowseOptions([]);
      setError(err instanceof Error ? err.message : 'This list of locations is unavailable.');
    } finally {
      setBrowseLoading(false);
    }
  }

  const currentBrowse = browsePath[browsePath.length - 1];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '10px' : '14px' }}>
      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }} aria-label="Selected locations">
          {selected.map((place) => (
            <span
              key={place.id}
              style={{ display: 'inline-flex', alignItems: 'center', paddingInlineStart: '12px', gap: '2px', borderRadius: '999px', border: '1px solid var(--border-subtle)', background: 'var(--badge-bg)', color: 'var(--text-primary)', fontSize: '12px', fontWeight: 600 }}
            >
              <MapPin size={12} aria-hidden="true" /> {place.name}
              <Button type="button" variant="ghost" size="icon" onClick={() => removePlace(place.id)} disabled={disabled} aria-label={`Remove ${place.name}`} style={{ borderRadius: '999px' }}>
                <X size={14} aria-hidden="true" />
              </Button>
            </span>
          ))}
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <Search size={14} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '12px', bottom: '15px', color: 'var(--text-muted)' }} />
        <Field label="Search countries">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
            placeholder="For example, Nigeria"
            autoComplete="off"
            disabled={disabled}
            style={{ paddingInlineStart: '34px' }}
          />
        </Field>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <Button type="button" variant="outline" size="sm" onClick={() => { setBrowseOpen(true); void browse([]); }} disabled={disabled || browseLoading}>
          <Globe2 size={14} aria-hidden="true" /> Browse by continent
        </Button>
        {value.length > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => { onChange([]); setSelected([]); }} disabled={disabled}>
            Clear all
          </Button>
        )}
      </div>

      {term && !countries && <p role="status" style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Loading countries…</p>}
      {term && countries && countries.length > 0 && matches.length === 0 && (
        <p role="status" style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No country matches “{query.trim()}”.</p>
      )}
      {error && <ActionFeedback variant="destructive" title={error} />}

      {matches.length > 0 && (
        <ul aria-label="Matching countries" style={{ listStyle: 'none', margin: 0, padding: 0, border: '1px solid var(--border-subtle)', borderRadius: '10px', overflow: 'hidden' }}>
          {matches.map((place) => {
            const added = value.includes(place.id);
            return (
              <li key={place.id}>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => { togglePlace(place); setQuery(''); }}
                  disabled={disabled}
                  aria-pressed={added}
                  style={{ width: '100%', textAlign: 'start', whiteSpace: 'normal', justifyContent: 'space-between', borderRadius: 0, color: 'var(--text-primary)' }}
                >
                  {place.name}
                  {added ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {browseOpen && (
        <div style={{ border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '12px', background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <strong style={{ fontSize: '12px' }}>Browse by continent</strong>
            <Button type="button" variant="ghost" size="icon" onClick={() => setBrowseOpen(false)} aria-label="Close browse">
              <X size={14} aria-hidden="true" />
            </Button>
          </div>
          <nav aria-label="Continent and region" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
            <Button type="button" variant="ghost" size="sm" onClick={() => void browse([])}>World</Button>
            {browsePath.map((place, index) => (
              <span key={place.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <ChevronRight size={10} aria-hidden="true" />
                <Button type="button" variant="ghost" size="sm" onClick={() => void browse(browsePath.slice(0, index + 1))}>{place.name}</Button>
              </span>
            ))}
          </nav>
          {browseLoading ? (
            <p role="status" style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Loading locations…</p>
          ) : browseOptions.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {browseOptions.map((place) => {
                // A country has nothing inside it to open, so tapping it adds or removes it.
                if (place.scope !== 'country') {
                  return (
                    <Button key={place.id} type="button" variant="outline" size="sm" onClick={() => void browse([...browsePath, place])}>
                      {place.name} <ChevronRight size={14} aria-hidden="true" />
                    </Button>
                  );
                }
                const added = value.includes(place.id);
                return (
                  <Button key={place.id} type="button" variant={added ? 'secondary' : 'outline'} size="sm" onClick={() => togglePlace(place)} disabled={disabled} aria-pressed={added} style={added ? { borderColor: 'var(--text-secondary)' } : undefined}>
                    {added ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />} {place.name}
                  </Button>
                );
              })}
            </div>
          ) : !error && (
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No countries are listed here.</p>
          )}
          {currentBrowse && (
            <Button
              type="button"
              variant={value.includes(currentBrowse.id) ? 'secondary' : 'default'}
              size="sm"
              onClick={() => togglePlace(currentBrowse)}
              disabled={disabled}
              aria-label={value.includes(currentBrowse.id) ? `Added all of ${currentBrowse.name}. Remove it` : undefined}
              style={{ alignSelf: 'flex-start', whiteSpace: 'normal', textAlign: 'start', ...(value.includes(currentBrowse.id) && { borderColor: 'var(--text-secondary)' }) }}
            >
              {value.includes(currentBrowse.id) ? <><Check size={14} aria-hidden="true" /> Added</> : <><Plus size={14} aria-hidden="true" /> Add all of {currentBrowse.name}</>}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
