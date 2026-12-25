import { RequirePlatformRole } from '@/features/platform/RequirePlatformRole';
import { TeamScreen } from '@/features/platform/TeamScreen';

export default function PlatformTeamRoute() {
  return (
    <RequirePlatformRole roles={[]}>
      <TeamScreen />
    </RequirePlatformRole>
  );
}
