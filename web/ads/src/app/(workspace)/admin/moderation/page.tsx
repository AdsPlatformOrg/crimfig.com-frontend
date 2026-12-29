'use client';

import { AdminModerationQueue } from '../../../../components/console/AdminModerationQueue';
import { StaffCategoryChanges } from '../../../../components/console/StaffCategoryChanges';

export default function AdsAdminModerationPage() {
  return (
    <>
      <StaffCategoryChanges />
      <AdminModerationQueue apiBase="" />
    </>
  );
}
