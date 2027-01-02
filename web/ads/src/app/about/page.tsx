import type { Metadata } from 'next';
import { AboutContent } from './AboutContent';
import { AboutFooter, AboutNavigation } from './AboutNavigation';

const aboutMetadata = {
  en: {
    title: 'About CRIMFIG',
    description: 'Who we are, what we do, and how CRIMFIG Ads serves advertisers and publishers.',
  },
  fr: {
    title: 'À propos de CRIMFIG',
    description: 'Découvrez notre équipe, notre activité et les outils que CRIMFIG Ads propose aux annonceurs et aux éditeurs.',
  },
  es: {
    title: 'Acerca de CRIMFIG',
    description: 'Conoce quiénes somos, qué hacemos y cómo CRIMFIG Ads ayuda a anunciantes y editores.',
  },
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  const { lang } = await searchParams;
  return aboutMetadata[lang === 'fr' || lang === 'es' ? lang : 'en'];
}

export default function AboutPage() {
  return (
    <div className="cf-marketing">
      <AboutNavigation />
      <AboutContent />
      <AboutFooter />
    </div>
  );
}
