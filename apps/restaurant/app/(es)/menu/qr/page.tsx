import { QrView } from '@/views/QrView';
import { innerMetadata } from '@/seo';

export const generateMetadata = innerMetadata('qr', 'es');

export default function Page() {
  return <QrView locale="es" />;
}
