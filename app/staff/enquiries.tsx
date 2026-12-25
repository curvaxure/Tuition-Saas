import { RequirePlanFeature } from '@/features/billing/PlanStates';
import { EnquiriesScreen } from '@/features/enquiries/EnquiriesScreen';

export default function StaffEnquiriesRoute() {
  return (
    <RequirePlanFeature feature="enquiries">
      <EnquiriesScreen />
    </RequirePlanFeature>
  );
}
