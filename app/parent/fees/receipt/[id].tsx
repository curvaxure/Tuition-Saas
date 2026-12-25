import { useLocalSearchParams } from 'expo-router';

import { ParentReceiptScreen } from '@/features/parent/ParentReceiptScreen';

export default function ParentReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ParentReceiptScreen id={id ?? ''} />;
}
