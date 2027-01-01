import { bookingMetadata } from '@/seo';
import { BookingView } from '@/views/BookingView';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => bookingMetadata('en');

export default function Page() {
  return <BookingView locale="en" />;
}
