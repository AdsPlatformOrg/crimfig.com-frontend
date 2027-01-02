'use client';

import { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { dashboardSession } from '../../../lib/session';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

/** PLAN-0233. The words are saved as proof of consent, so change them with NEWS_WORDS in the backend. */
export function EmailNewsSetting() {
  const [choice, setChoice] = useState<{ wants: boolean; emailConfirmed: boolean } | null>(null);
  const [problem, setProblem] = useState<'load' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    dashboardSession().getEmailNews().then(saved => { if (alive) { setChoice(saved); setProblem(null); } }, () => { if (alive) setProblem('load'); });
    return () => { alive = false; };
  }, [attempt]);

  async function change(wants: boolean) {
    setSaving(true); setProblem(null);
    // The switch moves only after the choice is saved.
    try { setChoice(await dashboardSession().updateEmailNews(wants)); } catch { setProblem('save'); } finally { setSaving(false); }
  }

  return (
    <section className="theme-card tw:flex tw:flex-col tw:gap-4 tw:p-6" aria-labelledby="email-news-heading">
      <div className="tw:flex tw:items-center tw:gap-2.5">
        <Mail size={20} color="var(--color-crimson)" aria-hidden="true" />
        <h2 id="email-news-heading" className="tw:m-0 tw:text-base tw:font-bold tw:text-ink">Email</h2>
      </div>
      {choice ? (
        <Switch
          label="CRIMFIG news by email"
          hint={choice.wants && !choice.emailConfirmed ? 'Starts after you confirm your email.' : 'We send it through Mailchimp, in the United States.'}
          error={problem === 'save' ? 'We could not save this. Please try again.' : undefined}
          checked={choice.wants}
          loading={saving}
          onChange={event => void change(event.target.checked)}
        />
      ) : problem === 'load' ? (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
          <p role="alert" className="tw:m-0 tw:text-label tw:text-ink">We could not load your choice.</p>
          <Button type="button" variant="outline" onClick={() => { setProblem(null); setAttempt(count => count + 1); }}>Try again</Button>
        </div>
      ) : <p role="status" className="tw:m-0 tw:text-label tw:text-ink">Loading your choice…</p>}
    </section>
  );
}
