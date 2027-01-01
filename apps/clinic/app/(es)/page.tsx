import { bookingMetadata } from '@/seo';
import { BookingView } from '@/views/BookingView';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => bookingMetadata('es');

export default function Page() {
  return <BookingView locale="es" />;
}
