import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { TeacherExamsScreen } from '@/features/exams/TeacherExamsScreen';

export default function TeacherExamsRoute() {
  return (
    <RequirePlanFeature feature="exams">
      <TeacherExamsScreen />
    </RequirePlanFeature>
  );
}
