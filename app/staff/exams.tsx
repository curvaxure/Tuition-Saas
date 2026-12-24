import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { ExamsScreen } from '@/features/exams/ExamsScreen';

export default function StaffExamsRoute() {
  return (
    <RequirePlanFeature feature="exams">
      <ExamsScreen section="staff" />
    </RequirePlanFeature>
  );
}
