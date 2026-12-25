import { CouponsScreen } from '@/features/platform/CouponsScreen';
import { RequirePlatformRole } from '@/features/platform/RequirePlatformRole';

export default function PlatformCouponsRoute() {
  return (
    <RequirePlatformRole roles={['billing', 'sales']}>
      <CouponsScreen />
    </RequirePlatformRole>
  );
}
