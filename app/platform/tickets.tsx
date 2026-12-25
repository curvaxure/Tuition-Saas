import { RequirePlatformRole } from '@/features/platform/RequirePlatformRole';
import { TicketsScreen } from '@/features/platform/TicketsScreen';

export default function PlatformTicketsRoute() {
  return (
    <RequirePlatformRole roles={['support']}>
      <TicketsScreen />
    </RequirePlatformRole>
  );
}
