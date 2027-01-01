import { QualityView } from '@/views/QualityView';
import { innerMetadata } from '@/seo';

export const generateMetadata = innerMetadata('quality', 'es');

export default function Page() {
  return <QualityView locale="es" />;
}
