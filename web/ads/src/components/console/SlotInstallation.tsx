'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { sessionFetch } from '../../lib/session';
import { Button } from '../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import styles from './SlotInstallation.module.css';

export type SlotEmbed = {
  sdkSnippet?: string;
  slotSnippet?: string;
  htmlSnippet?: string;
  nextJsSnippet?: string;
  consentInstructions?: string;
  domain?: string | null;
  ownershipVerified?: boolean;
  retired?: boolean;
};

/** The WordPress plugin only accepts generated slot tags. */
export function wordPressShortcode(slotTagId: string) {
  return /^cf-slot-[a-z0-9-]{1,56}$/.test(slotTagId) ? `[crimfig_ad slot="${slotTagId}"]` : undefined;
}

/** Loads a slot's code. The owner and staff read it from different addresses. */
export function useSlotEmbed(endpoint: string) {
  const [embed, setEmbed] = useState<SlotEmbed | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setEmbed(null);
    setError('');
    async function loadEmbed() {
      try {
        const response = await sessionFetch(endpoint, { cache: 'no-store', signal: controller.signal });
        const json = await response.json();
        if (!response.ok || !json.data) throw new Error(json.message || 'Installation instructions unavailable.');
        if (!controller.signal.aborted) setEmbed(json.data);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Installation instructions unavailable.');
      }
    }
    void loadEmbed();
    return () => controller.abort();
  }, [endpoint, attempt]);

  return { embed, error, retry: () => setAttempt(current => current + 1) };
}

/** The code for one ad slot in each format, with copy buttons. */
export function SlotInstallation({ embed, error, onRetry, slotTagId, wordPressSetup }: {
  embed: SlotEmbed | null; error: string; onRetry: () => void; slotTagId: string; wordPressSetup: ReactNode;
}) {
  const combinedHtml = embed?.sdkSnippet && embed.slotSnippet ? undefined : embed?.htmlSnippet;
  const shortcode = wordPressShortcode(slotTagId);

  return <section className={styles.installation}>
    {error && <ActionFeedback variant="destructive" title={error} action={
      <Button type="button" variant="outline" onClick={onRetry}>Retry installation instructions</Button>
    } />}
    {!embed && !error && <p role="status">Loading installation instructions…</p>}
    {embed && <Tabs defaultValue="html">
      <TabsList aria-label="Installation format" className={styles.installationTabs}>
        <TabsTrigger value="html">HTML</TabsTrigger>
        <TabsTrigger value="react">React / Next.js</TabsTrigger>
        <TabsTrigger value="wordpress">WordPress</TabsTrigger>
      </TabsList>
      <TabsContent value="html">
        <p>Load the SDK once per page. Place the slot markup where you want the ad to appear.</p>
        {combinedHtml ? <InstallationSnippet label="HTML installation" code={combinedHtml} /> : <>
          {embed.sdkSnippet ? <InstallationSnippet label="Page SDK" code={embed.sdkSnippet} /> : <p>Page SDK snippet unavailable.</p>}
          {embed.slotSnippet ? <InstallationSnippet label="Slot markup" code={embed.slotSnippet} /> : <p>Slot markup snippet unavailable.</p>}
        </>}
        {embed.consentInstructions && <p>{embed.consentInstructions}</p>}
      </TabsContent>
      <TabsContent value="react">
        {embed.nextJsSnippet ? <>
          <p>Use this example with your application's existing CrimFigAdSlot component. Pass your visitor's measurement consent choice before mounting.</p>
          <InstallationSnippet label="React / Next.js snippet" code={embed.nextJsSnippet} />
        </> : <p>React / Next.js snippet unavailable.</p>}
      </TabsContent>
      <TabsContent value="wordpress">
        <p>{wordPressSetup}</p>
        <p>In WordPress, refresh slots under <strong>Settings → Crimfig Ads</strong>. Select this slot in the <strong>Crimfig Ad Slot</strong> block or paste the shortcode into a Shortcode block.</p>
        {shortcode ? <InstallationSnippet label="WordPress shortcode" code={shortcode} /> : <p>A WordPress shortcode is unavailable for this slot.</p>}
      </TabsContent>
    </Tabs>}
  </section>;
}

function InstallationSnippet({ label, code }: { label: string; code: string }) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Copied.');
    } catch {
      setMessage('Could not copy. Select and copy the code manually.');
    }
  }

  return <div className={styles.snippet}>
    <div className={styles.snippetHeader}>
      <h3>{label}</h3>
      <Button type="button" variant="outline" size="sm" aria-label={`Copy ${label}`} onClick={() => void copy()}>Copy</Button>
    </div>
    <pre className={styles.code} tabIndex={0} aria-label={label}><code>{code}</code></pre>
    {message && <p role="status">{message}</p>}
  </div>;
}
