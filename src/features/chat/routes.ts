import type { Role } from '@/services/api';

/** The Chat tab of a role's section (M4). Conversations live at /chat/[id]. */
export function chatHomeHref(role: Role | 'parent'): string {
  switch (role) {
    case 'student':
      return '/student/chat';
    case 'teacher':
      return '/teacher/chat';
    case 'parent':
      return '/parent/chats';
    default:
      return '/staff/chat';
  }
}
