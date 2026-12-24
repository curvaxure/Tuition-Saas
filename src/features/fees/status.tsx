import { useTranslation } from 'react-i18next';

import { StatusLabel } from '@/components/ui';
import type { Status } from '@/components/ui/statusStyles';
import type { InstallmentStatus } from '@/services/feesApi';

/**
 * An installment's status. Staff see "Overdue" in amber; students never
 * do (ui-context.md: fees are calm and neutral for students), so for
 * them an overdue installment simply reads "Due".
 */
export function InstallmentStatusLabel({
  status,
  forStudent = false,
}: {
  status: InstallmentStatus;
  forStudent?: boolean;
}) {
  const { t } = useTranslation();
  const style: Record<InstallmentStatus, Status> = {
    paid: 'paid',
    part_paid: 'pending',
    due: 'pending',
    overdue: forStudent ? 'pending' : 'late',
    upcoming: 'upcoming',
  };
  const word =
    forStudent && status === 'overdue' ? t('fees.status.due') : t(`fees.status.${status}`);
  return <StatusLabel status={style[status]} label={word} />;
}
