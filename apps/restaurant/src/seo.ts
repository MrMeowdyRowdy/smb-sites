import type { Metadata, ResolvingMetadata } from 'next';
import { type Locale, type RouteId, pathFor } from '@smb/i18n';
import { meta } from './copy';
import { siteUrl } from './lib/content';

export function pageMetadata(id: RouteId, locale: Locale): Metadata {
  const { title, description } = meta[id][locale];
  const path = pathFor(id, locale);
  return {
    metadataBase: new URL(siteUrl),
    title,
    description,
    alternates: {
      canonical: path,
      languages: { es: pathFor(id, 'es'), en: pathFor(id, 'en'), 'x-default': pathFor(id, 'es') },
    },
    openGraph: { title, description, url: path, siteName: 'Neblina', type: 'website', locale: locale === 'es' ? 'es_EC' : 'en_US' },
  };
}

/**
 * generateMetadata for a page below the home. A page's openGraph replaces the inherited one whole, preview image included,
 * so these pages pass the generated image on; without it a shared menu link has no picture.
 */
export const innerMetadata = (id: RouteId, locale: Locale) => async (_props: unknown, parent: ResolvingMetadata): Promise<Metadata> => {
  const own = pageMetadata(id, locale);
  const images = (await parent).openGraph?.images ?? [];
  return { ...own, openGraph: { ...own.openGraph, images }, twitter: { card: 'summary_large_image' } };
};
