import { create } from 'zustand';

/**
 * How many chat screens are on screen (M4). Students and parents hold the
 * chat realtime subscription only while this is above 0 (architecture.md
 * invariant 9, narrowed for chat in context/specs/m4-chat.md).
 */
interface ChatPresenceState {
  open: number;
  enter: () => void;
  leave: () => void;
}

export const useChatPresence = create<ChatPresenceState>((set) => ({
  open: 0,
  enter: () => set((state) => ({ open: state.open + 1 })),
  leave: () => set((state) => ({ open: Math.max(0, state.open - 1) })),
}));
