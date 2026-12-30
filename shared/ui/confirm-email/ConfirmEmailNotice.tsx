'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../localization/LocalizationProvider';
import type { Locale } from '../localization/locale';
import { confirmEmailResult, type ConfirmEmailResult } from './result';
import styles from './ConfirmEmailNotice.module.css';

interface AccountSession {
  getProfile(): Promise<{ emailVerified?: boolean }>;
  request(input: URL, init?: RequestInit): Promise<Response>;
}
type Copy = Record<'title' | 'account' | 'deposit' | 'help' | 'send' | 'sending' | Exclude<ConfirmEmailResult, 'confirmed'>, string>;

const COPY: Partial<Record<Locale, Copy>> = {
  en: {
    title: 'Confirm your email',
    account: 'You need to do this before you can add money and before ads can run.',
    deposit: 'You need to do this before you can add money. Nothing has been charged.',
    help: 'Open the link in the email we sent you. Check your spam folder if you cannot find it.',
    send: 'Send a new link', sending: 'Sending…',
    sent: 'A new link is on its way. It should arrive within a few minutes and works for 24 hours.',
    wait: 'We sent you a link less than a minute ago. Check your email, then try again if it has not arrived.',
    limit: 'You have asked for several links. Use the newest one, or try again in an hour.',
    signin: 'Sign in again, then ask for a new link.',
    error: 'We could not send a new link. Please try again.',
  },
  fr: {
    title: 'Confirmez votre e-mail',
    account: 'Vous devez le faire avant de pouvoir ajouter de l’argent et avant que les annonces puissent être diffusées.',
    deposit: 'Vous devez le faire avant de pouvoir ajouter de l’argent. Rien n’a été débité.',
    help: 'Ouvrez le lien dans l’e-mail que nous vous avons envoyé. Vérifiez vos spams si vous ne le trouvez pas.',
    send: 'Envoyer un nouveau lien', sending: 'Envoi…',
    sent: 'Un nouveau lien est en route. Il devrait arriver dans quelques minutes et fonctionne pendant 24 heures.',
    wait: 'Nous vous avons envoyé un lien il y a moins d’une minute. Consultez vos e-mails, puis réessayez s’il n’est pas arrivé.',
    limit: 'Vous avez demandé plusieurs liens. Utilisez le plus récent ou réessayez dans une heure.',
    signin: 'Reconnectez-vous, puis demandez un nouveau lien.',
    error: 'Nous n’avons pas pu envoyer de nouveau lien. Veuillez réessayer.',
  },
  es: {
    title: 'Confirma tu correo',
    account: 'Debes hacerlo antes de poder añadir dinero y antes de que los anuncios puedan mostrarse.',
    deposit: 'Debes hacerlo antes de poder añadir dinero. No se ha cobrado nada.',
    help: 'Abre el enlace del correo que te enviamos. Mira en la carpeta de spam si no lo encuentras.',
    send: 'Enviar un nuevo enlace', sending: 'Enviando…',
    sent: 'Un nuevo enlace está en camino. Debería llegar en unos minutos y funciona durante 24 horas.',
    wait: 'Te enviamos un enlace hace menos de un minuto. Revisa tu correo y vuelve a intentarlo si no ha llegado.',
    limit: 'Has pedido varios enlaces. Usa el más reciente o inténtalo de nuevo en una hora.',
    signin: 'Inicia sesión de nuevo y pide un nuevo enlace.',
    error: 'No pudimos enviar un nuevo enlace. Inténtalo de nuevo.',
  },
};

/** Asks for confirmation while the email is known to be unconfirmed. Otherwise shows `children`, if any. */
export function ConfirmEmailNotice({ session, reason = 'account', children }: { session: AccountSession; reason?: 'account' | 'deposit'; children?: React.ReactNode }) {
  const { locale } = useLanguage();
  const copy = COPY[locale] ?? COPY.en!;
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Exclude<ConfirmEmailResult, 'confirmed'> | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    const load = () => { void session.getProfile().then(profile => {
      if (active) setUnconfirmed(profile.emailVerified === false);
    }).catch(() => { /* Unknown is not unconfirmed. The server still checks every deposit. */ }); };
    load();
    window.addEventListener('crimfig-profile-updated', load);
    return () => { active = false; window.removeEventListener('crimfig-profile-updated', load); };
  }, [session]);

  // The link usually opens in another tab, so look again when this one comes back.
  useEffect(() => {
    if (!unconfirmed) return;
    const recheck = () => window.dispatchEvent(new Event('crimfig-profile-updated'));
    window.addEventListener('focus', recheck);
    return () => window.removeEventListener('focus', recheck);
  }, [unconfirmed]);

  if (!unconfirmed) return <>{children}</>;

  const send = async () => {
    if (busy.current) return;
    busy.current = true; setSending(true); setResult(null);
    try {
      const outcome = await confirmEmailResult(await session.request(new URL('/api/v1/auth/resend-verification', window.location.origin), { method: 'POST' }));
      if (outcome === 'confirmed') window.dispatchEvent(new Event('crimfig-profile-updated'));
      else setResult(outcome);
    } catch { setResult('error'); }
    finally { busy.current = false; setSending(false); }
  };

  return (
    <section className={`cf-alert cf-alert--warning ${styles.notice}`} aria-label={copy.title}>
      <div className={styles.text}>
        <strong>{copy.title}</strong>
        <p>{copy[reason]}</p>
        <p>{copy.help}</p>
        <p role="status" className={styles.result}>{result && copy[result]}</p>
      </div>
      <button type="button" className={`cf-button cf-button--outline cf-button--sm ${styles.send}`} disabled={sending} aria-busy={sending || undefined} onClick={() => void send()}>
        {sending ? copy.sending : copy.send}
      </button>
    </section>
  );
}
