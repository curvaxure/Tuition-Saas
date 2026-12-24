import { useLocalSearchParams } from 'expo-router';

import { StudentProfileScreen } from '@/features/accounts/StudentProfileScreen';

export default function StaffStudentProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StudentProfileScreen key={id} id={id} />;
}
