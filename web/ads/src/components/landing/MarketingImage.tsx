'use client';

import Image, { type ImageLoaderProps } from 'next/image';

/**
 * Sizes saved in public/img/marketing, so the first visitor does not wait for them to be made.
 * They are small and load with the page, so fast scrolling shows no blank spaces.
 */
const readyMade = ({ src, width }: ImageLoaderProps) =>
  `/img/marketing/${src}${width <= 828 ? '-828' : width <= 1200 ? '-1200' : ''}.webp`;

export function MarketingImage({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return <Image loader={readyMade} src={src} alt={alt} fill sizes="100vw" {...(priority ? { priority } : { loading: 'eager' })} />;
}
