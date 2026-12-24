import { AttendanceSheetScreen } from '@/features/attendance/AttendanceSheetScreen';
import { useCanEditTimetable } from '@/features/timetable/StaffTimetableScreen';

export default function StaffAttendanceSheetRoute() {
  return <AttendanceSheetScreen section="staff" canEdit={useCanEditTimetable()} />;
}
