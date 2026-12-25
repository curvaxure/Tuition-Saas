import { useLocalSearchParams } from 'expo-router';

import { InstituteScreen } from '@/features/platform/InstituteScreen';

export default function PlatformInstituteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <InstituteScreen id={String(id)} />;
}
