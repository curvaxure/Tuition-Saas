import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { TeacherPayScreen } from '@/features/teacherPay/TeacherPayScreen';

export default function StaffTeacherPayRoute() {
  return (
    <RequirePlanFeature feature="teacherPayLeave">
      <TeacherPayScreen />
    </RequirePlanFeature>
  );
}
