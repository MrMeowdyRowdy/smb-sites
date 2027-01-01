import { ConfirmationView, confirmationMetadata } from '@/views/ConfirmationView';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props) => confirmationMetadata('es', (await params).id);

export default async function Page({ params }: Props) {
  return <ConfirmationView locale="es" id={(await params).id} />;
}
