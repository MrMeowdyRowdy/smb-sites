import type { Locale } from '@smb/i18n';

// On its own so that client components can use it without bundling the content files and their validators.
export type L10n = { es: string; en: string };
export const pick = (v: L10n, locale: Locale) => v[locale];
