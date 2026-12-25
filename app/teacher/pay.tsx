import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { MyPayScreen } from '@/features/teacherPay/MyPayScreen';

export default function TeacherPayRoute() {
  return (
    <RequirePlanFeature feature="teacherPayLeave">
      <MyPayScreen />
    </RequirePlanFeature>
  );
}
