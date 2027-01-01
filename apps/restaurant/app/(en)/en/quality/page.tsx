import { QualityView } from '@/views/QualityView';
import { innerMetadata } from '@/seo';

export const generateMetadata = innerMetadata('quality', 'en');

export default function Page() {
  return <QualityView locale="en" />;
}
