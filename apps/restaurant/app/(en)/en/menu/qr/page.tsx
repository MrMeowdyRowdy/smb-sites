import { QrView } from '@/views/QrView';
import { innerMetadata } from '@/seo';

export const generateMetadata = innerMetadata('qr', 'en');

export default function Page() {
  return <QrView locale="en" />;
}
