import { notFound } from 'next/navigation';
import { notFoundMetadata } from '@/seo';

export const dynamic = 'force-dynamic';
export const metadata = notFoundMetadata('es');

/** Any other path: answer 404 inside this language's layout (two root layouts share no global one). */
export default function Page() {
  notFound();
}
