import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { TeacherLeaveScreen } from '@/features/teacherLeave/TeacherLeaveScreen';

export default function TeacherLeaveRoute() {
  return (
    <RequirePlanFeature feature="teacherPayLeave">
      <TeacherLeaveScreen />
    </RequirePlanFeature>
  );
}
