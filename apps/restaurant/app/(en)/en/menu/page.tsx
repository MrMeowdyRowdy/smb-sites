import { MenuView } from '@/views/MenuView';
import { innerMetadata } from '@/seo';

export const generateMetadata = innerMetadata('menu', 'en');

export default function Page() {
  return <MenuView locale="en" />;
}
