import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { StaffExamsScreen } from '@/features/exams/StaffExams';

export default function StaffExamsRoute() {
  return (
    <RequirePlanFeature feature="exams">
      <StaffExamsScreen />
    </RequirePlanFeature>
  );
}
