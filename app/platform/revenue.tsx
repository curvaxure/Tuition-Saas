import { RequirePlatformRole } from '@/features/platform/RequirePlatformRole';
import { RevenueScreen } from '@/features/platform/RevenueScreen';

export default function PlatformRevenueRoute() {
  return (
    <RequirePlatformRole roles={['billing']}>
      <RevenueScreen />
    </RequirePlatformRole>
  );
}
