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

/** A complete React component made from the slot's normal code, so it needs nothing else from CrimFig. */
export function reactExample({ sdkSnippet, slotSnippet }: SlotEmbed) {
  const src = sdkSnippet?.match(/\ssrc="([^"]+)"/)?.[1];
  const tag = slotSnippet?.match(/<ins\s([^>]*)>/)?.[1];
  const data = [...(tag ?? '').matchAll(/(data-[a-z-]+)="([^"]*)"/g)].map(([attribute]) => attribute);
  if (!src || !data.some(attribute => attribute.startsWith('data-ad-slot='))) return undefined;
  return `'use client';
import { useEffect } from 'react';

const SCRIPT = '${src}';

export default function CrimFigAd() {
  useEffect(() => {
    if (document.querySelector(\`script[src="\${SCRIPT}"]\`)) return;
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  }, []);

  return (
    <ins
      className="crimfig-pub-slot"
      style={{ display: 'block', minHeight: 0 }}
${data.map(attribute => `      ${attribute}`).join('\n')}
    />
  );
}`;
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
  const code = embed?.htmlSnippet ?? (embed?.sdkSnippet && embed.slotSnippet ? `${embed.slotSnippet}\n${embed.sdkSnippet}` : undefined);
  const example = embed ? reactExample(embed) : undefined;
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
        {code ? <InstallationSnippet label="Website code" code={code} /> : <p>The code is unavailable right now.</p>}
        {(embed.sdkSnippet && embed.slotSnippet || embed.consentInstructions) && <details className={styles.more}>
          <summary>More options</summary>
          {embed.sdkSnippet && embed.slotSnippet && <>
            <p>More than one ad on the same page? Add the script once, then add the slot code for each ad.</p>
            <InstallationSnippet label="Script" code={embed.sdkSnippet} />
            <InstallationSnippet label="Slot code" code={embed.slotSnippet} />
          </>}
          {embed.consentInstructions && <p>{embed.consentInstructions}</p>}
        </details>}
      </TabsContent>
      <TabsContent value="react">
        {example ? <>
          <p>Save this as <strong>CrimFigAd.jsx</strong>, then put <code>{'<CrimFigAd />'}</code> where you want the ad to show.</p>
          <InstallationSnippet label="React code" code={example} />
        </> : <p>The React code is unavailable right now.</p>}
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
