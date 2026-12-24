import { useTranslation } from 'react-i18next';

import { StatusLabel } from '@/components/ui';
import type { LeaveStatus } from '@/services/leaveApi';

/** A leave request's status in style B (withdrawn shows like cancelled). */
export function LeaveStatusLabel({ status }: { status: LeaveStatus }) {
  const { t } = useTranslation();
  if (status === 'withdrawn') {
    return <StatusLabel status="cancelled" label={t('leave.withdrawn')} />;
  }
  return <StatusLabel status={status} label={t(`leave.status.${status}`)} />;
}
