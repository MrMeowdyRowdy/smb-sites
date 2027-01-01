import { ConfirmationView, confirmationMetadata } from '@/views/ConfirmationView';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props) => confirmationMetadata('en', (await params).id);

export default async function Page({ params }: Props) {
  return <ConfirmationView locale="en" id={(await params).id} />;
}
