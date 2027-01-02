'use client';
import React, { useEffect, useId, useState } from 'react';
import { ecosystemOrigin } from '../origins';
import { findAnswers, HELP_ANSWERS, HELP_TOPICS, type HelpAnswer, type HelpTopic, topicFromHash } from './answers';
import styles from './HelpAnswers.module.css';

const origin = (app: 'ads' | 'billing' | 'auth') => {
  const auth = process.env.NEXT_PUBLIC_AUTH_WEB_URL;
  return ecosystemOrigin(app, { ads: process.env.NEXT_PUBLIC_ADS_WEB_URL, billing: process.env.NEXT_PUBLIC_BILLING_WEB_URL, auth }[app], auth);
};

/** Search, four topics and the answers. The same on the public Help page and on Help & Support in every app. */
export function HelpAnswers({ messageHref }: {
  /** Where "Send us a message" goes when nothing is found. */
  messageHref: string;
}) {
  const [topic, setTopic] = useState<HelpTopic | null>(null);
  const [query, setQuery] = useState('');
  const id = useId();

  // Old FAQ addresses and links from other pages end in the topic, such as #money.
  useEffect(() => {
    const open = () => {
      const linked = topicFromHash(window.location.hash);
      if (linked) { setTopic(linked); setQuery(''); }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const searching = query.trim() !== '';
  const answers: readonly HelpAnswer[] = searching ? findAnswers(query) : HELP_ANSWERS.filter(item => topic ? item.topic === topic : item.common);
  const title = searching ? 'Answers' : HELP_TOPICS.find(item => item.id === topic)?.label ?? 'Common questions';

  return (
    <section className={styles.help} aria-labelledby={`${id}-title`}>
      <label className={styles.search}>
        Search for an answer
        <input type="search" value={query} maxLength={100} autoComplete="off" onChange={event => setQuery(event.target.value)} />
      </label>
      <div role="group" aria-label="Topics" className={styles.topics}>
        {HELP_TOPICS.map(item => (
          <button key={item.id} type="button" aria-pressed={!searching && topic === item.id} className={styles.topic}
            onClick={() => { setTopic(!searching && topic === item.id ? null : item.id); setQuery(''); }}>
            {item.label}
          </button>
        ))}
      </div>
      <h2 id={`${id}-title`}>{title}</h2>
      <p role="status" className={styles.count}>
        {!searching ? '' : answers.length ? `${answers.length} found` : 'We found no answer for that. Try other words, or send us a message.'}
      </p>
      {searching && !answers.length && <a href={messageHref} className={styles.noResult}>Send us a message</a>}
      <div className={styles.answers}>
        {answers.map(item => (
          <details key={item.id} className={styles.answer}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
            {item.link && <p><a href={origin(item.link.app) + item.link.path}>{item.link.label}</a></p>}
          </details>
        ))}
      </div>
    </section>
  );
}
