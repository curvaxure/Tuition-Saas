import { create } from 'zustand';

/**
 * What staff screens are filtered by: the SuperAdmin's branch picker
 * (null = all branches) and the year picker (null = the current year).
 * A filter only; RLS decides what can be read. Reset on sign-out.
 */
interface ScopeState {
  branchId: string | null;
  yearId: string | null;
  setBranch: (branchId: string | null) => void;
  setYear: (yearId: string | null) => void;
  reset: () => void;
}

export const useScope = create<ScopeState>()((set) => ({
  branchId: null,
  yearId: null,
  setBranch: (branchId) => set({ branchId }),
  setYear: (yearId) => set({ yearId }),
  reset: () => set({ branchId: null, yearId: null }),
}));
