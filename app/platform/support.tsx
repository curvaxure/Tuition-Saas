import { useLocalSearchParams } from 'expo-router';

import { RequirePlatformRole } from '@/features/platform/RequirePlatformRole';
import { SupportScreen } from '@/features/platform/SupportScreen';

export default function PlatformSupportRoute() {
  const { centre } = useLocalSearchParams<{ centre?: string }>();
  return (
    <RequirePlatformRole roles={['support']}>
      <SupportScreen centreId={centre ?? null} />
    </RequirePlatformRole>
  );
}
