import { router } from 'expo-router';

import { AdmitStudentScreen } from '@/features/accounts/AdmitStudentScreen';
import { RequirePlanRoom } from '@/features/billing/PlanStates';

export default function StaffAdmitStudentRoute() {
  return (
    <RequirePlanRoom what="students" onMarkLeft={() => router.replace('/staff/students')}>
      <AdmitStudentScreen />
    </RequirePlanRoom>
  );
}
