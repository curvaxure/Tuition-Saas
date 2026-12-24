import { useLocalSearchParams } from 'expo-router';

import { ChatReportScreen } from '@/features/chat/ChatReportsScreen';

export default function StaffChatReportRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatReportScreen key={id} id={id} />;
}
