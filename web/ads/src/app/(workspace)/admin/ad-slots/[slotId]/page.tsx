import { AdminSlotPage } from '@/components/console/AdminSlotPage';

export default async function Page({ params }: { params: Promise<{ slotId: string }> }) {
  return <AdminSlotPage slotId={(await params).slotId} />;
}
