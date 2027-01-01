import type { Metadata } from 'next';
import type { Locale } from '@smb/i18n';
import { bookingPath, copy } from './copy';
import { content } from './lib/content';

/** Booking page head. Canonical and hreflang need the public address, so they appear only when SITE_URL is set (read per request). */
export function bookingMetadata(locale: Locale): Metadata {
  const c = copy(locale);
  const site = process.env.SITE_URL;
  return {
    title: `${c.title} | ${content.name}`,
    description: c.description,
    ...(site && {
      metadataBase: new URL(site),
      alternates: { canonical: bookingPath(locale), languages: { es: bookingPath('es'), en: bookingPath('en'), 'x-default': bookingPath('es') } },
    }),
  };
}

export const notFoundMetadata = (locale: Locale): Metadata => ({ title: `${copy(locale).notFoundTitle} | ${content.name}` });
