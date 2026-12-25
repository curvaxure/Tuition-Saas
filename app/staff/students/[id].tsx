import { useLocalSearchParams } from 'expo-router';

import { StudentProfileScreen } from '@/features/accounts/StudentProfileScreen';

export default function StaffStudentProfileRoute() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  return <StudentProfileScreen key={id} id={id} edit={edit === '1'} />;
}
