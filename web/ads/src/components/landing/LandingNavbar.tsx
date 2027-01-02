'use client';

import React, { useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CrimFigLogo } from '../CrimFigLogo';
import { Button } from '../ui/button';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { adsPreviewHref, usePreviewCopy } from './usePreviewCopy';
import { useEntryLinks } from './useEntryLinks';

const links = [
  { href: '/', label: 'home' },
  { href: '/about', label: 'about' },
] as const;

export function LandingNavbar() {
  const t = useTranslations('common');
  const { locale } = useLanguage();
  const copy = usePreviewCopy();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const entry = useEntryLinks();
  const actions = entry.signedIn
    ? [{ href: entry.dashboard, label: copy('Open dashboard'), primary: true }]
    : [{ href: entry.signIn, label: copy('Sign in'), primary: false }, { href: entry.signUp, label: copy('Create account'), primary: true }];

  return (
    <header
      className="cf-site-header"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && mobileMenuOpen) {
          setMobileMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }}
    >
      <div className="cf-site-header-inner">
        <CrimFigLogo
          href={adsPreviewHref('/', locale)} variant="brand"
          size={42}
          app="Ads"
        />

        <nav className="cf-site-nav" aria-label={copy('Main navigation')}>
          {links.map((link) => (
            <Link key={link.href} href={adsPreviewHref(link.href, locale)} className="cf-site-nav-link">
              {t(link.label)}
            </Link>
          ))}
          <Link href={adsPreviewHref('/how-to-use', locale)} className="cf-site-nav-link">
            {copy('How to Use')}
          </Link>
          <Link href={adsPreviewHref('/help', locale)} className="cf-site-nav-link">
            {copy('Help & Support')}
          </Link>
        </nav>

        <div className="cf-site-actions">
          <LanguagePicker desktopOnly />
          {actions.map((action) => (
            <Button key={action.label} asChild variant={action.primary ? 'default' : 'outline'} size="sm"><a href={action.href}>{action.label}</a></Button>
          ))}
          <Button
            ref={menuButtonRef}
            className="cf-mobile-menu-toggle"
            variant="outline"
            size="icon"
            aria-label={copy(mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu')}
            aria-expanded={mobileMenuOpen}
            aria-controls="ads-mobile-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </Button>
        </div>
      </div>

      {locale === 'fr' && <p className="cf-site-header-inner">Aperçu en français. Certaines pages sont encore en anglais.</p>}
      {locale === 'es' && <p className="cf-site-header-inner">Vista previa en español. Algunas páginas siguen en inglés.</p>}

      <nav
        id="ads-mobile-navigation"
        className="cf-mobile-nav-panel"
        aria-label={copy('Mobile navigation')}
        hidden={!mobileMenuOpen}
      >
        <LanguagePicker />
          {links.map((link) => (
            <Link
              key={link.href}
              href={adsPreviewHref(link.href, locale)}
              className="cf-site-nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t(link.label)}
            </Link>
          ))}
          <Link
            href={adsPreviewHref('/how-to-use', locale)}
            className="cf-site-nav-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            {copy('How to Use')}
          </Link>
          <Link
            href={adsPreviewHref('/help', locale)}
            className="cf-site-nav-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            {copy('Help & Support')}
          </Link>
          {actions.map((action) => (
            <Button key={action.label} asChild variant={action.primary ? 'default' : 'outline'} className="cf-mobile-nav-cta"><a href={action.href}>{action.label}</a></Button>
          ))}
      </nav>
    </header>
  );
}
