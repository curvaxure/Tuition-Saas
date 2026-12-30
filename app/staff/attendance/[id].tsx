import { StaffSheetScreen } from '@/features/attendance/StaffSheetScreen';
import { useCanMarkAttendance } from '@/features/attendance/useCanMarkAttendance';

export default function StaffAttendanceSheetRoute() {
  return <StaffSheetScreen canEdit={useCanMarkAttendance()} />;
}
