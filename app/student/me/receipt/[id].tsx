import { useLocalSearchParams } from 'expo-router';

import { StudentReceiptScreen } from '@/features/fees/StudentReceiptScreen';

export default function StudentReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StudentReceiptScreen id={id ?? ''} />;
}
