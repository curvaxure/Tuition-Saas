import { router, useLocalSearchParams } from 'expo-router';

import { useChatScreenOpen } from './ChatRealtimeBridge';
import { ChatInfoScreen } from './ChatInfoScreen';
import { ChatMediaScreen } from './ChatMediaScreen';
import { ConversationView } from './ConversationView';
import { NewGroupScreen } from './NewGroupScreen';
import { chatHomeHref } from './routes';
import { useMe } from './useMe';

function useChatId(): string {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return typeof id === 'string' ? id : '';
}

/** /chat/[id]: one chat, full screen. */
export function ConversationRoute() {
  const id = useChatId();
  const me = useMe();
  useChatScreenOpen();
  if (!me) return null;
  const back = () =>
    router.canGoBack() ? router.back() : router.replace(chatHomeHref(me.role) as never);
  return <ConversationView id={id} meId={me.id} meName={me.fullName} onBack={back} />;
}

/** /chat/[id]/info */
export function InfoRoute() {
  const id = useChatId();
  const me = useMe();
  useChatScreenOpen();
  if (!me) return null;
  return <ChatInfoScreen id={id} meId={me.id} homeHref={chatHomeHref(me.role)} />;
}

/** /chat/[id]/media */
export function MediaRoute() {
  const id = useChatId();
  useChatScreenOpen();
  return <ChatMediaScreen id={id} />;
}

/** /chat/[id]/add: add members to a group. */
export function AddMembersRoute() {
  const id = useChatId();
  const me = useMe();
  useChatScreenOpen();
  if (!me) return null;
  return (
    <NewGroupScreen
      meRole={me.role}
      meName={me.fullName}
      addTo={id}
      homeHref={chatHomeHref(me.role)}
    />
  );
}

/** /chat/new-group */
export function NewGroupRoute() {
  const me = useMe();
  useChatScreenOpen();
  if (!me) return null;
  return <NewGroupScreen meRole={me.role} meName={me.fullName} homeHref={chatHomeHref(me.role)} />;
}
