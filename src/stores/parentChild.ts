import { create } from 'zustand';

/**
 * Which of a parent's children the parent screens show (M3). A filter
 * only: the database checks the link on every read. Reset on sign-out and
 * on every switch of person, like the staff scope.
 */
interface ParentChildState {
  childId: string | null;
  setChild: (childId: string) => void;
  reset: () => void;
}

export const useParentChild = create<ParentChildState>()((set) => ({
  childId: null,
  setChild: (childId) => set({ childId }),
  reset: () => set({ childId: null }),
}));
