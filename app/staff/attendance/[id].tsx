import { StaffSheetScreen } from '@/features/attendance/StaffSheetScreen';
import { useCanEditTimetable } from '@/features/timetable/StaffTimetableScreen';

export default function StaffAttendanceSheetRoute() {
  return <StaffSheetScreen canEdit={useCanEditTimetable()} />;
}
