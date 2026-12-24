import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { ExamsScreen } from '@/features/exams/ExamsScreen';

export default function TeacherExamsRoute() {
  return (
    <RequirePlanFeature feature="exams">
      <ExamsScreen section="teacher" />
    </RequirePlanFeature>
  );
}
