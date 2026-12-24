import type { Status } from '@/components/ui/statusStyles';
import type { AttendanceStatus } from '@/services/attendanceApi';

/** The StatusLabel style of an attendance mark. */
export function markStyle(status: AttendanceStatus): Status {
  return status === 'on_leave' ? 'onLeave' : status;
}
