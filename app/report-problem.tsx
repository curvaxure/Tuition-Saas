import { RequireSection } from '@/features/auth/RequireSection';
import { ReportProblemScreen } from '@/features/problems/ReportProblemScreen';

export default function ReportProblemRoute() {
  return (
    <RequireSection section="any">
      <ReportProblemScreen />
    </RequireSection>
  );
}
