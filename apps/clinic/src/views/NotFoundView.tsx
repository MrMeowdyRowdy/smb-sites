import type { Locale } from '@smb/i18n';
import { Shell } from '@/components/Shell';
import { bookingPath, copy } from '@/copy';

export function NotFoundView({ locale }: { locale: Locale }) {
  const c = copy(locale);
  return (
    <Shell locale={locale}>
      <h1>{c.notFoundTitle}</h1>
      <p>{c.notFoundText}</p>
      <p><a href={bookingPath(locale)}>{c.notFoundBack}</a></p>
    </Shell>
  );
}
