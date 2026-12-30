import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import * as parentApi from '@/services/parentApi';
import { useParentChild } from '@/stores/parentChild';

export const parentKeys = {
  all: ['parent'] as const,
  children: () => [...parentKeys.all, 'children'] as const,
  lectures: (studentId: string, from: string, to: string) =>
    [...parentKeys.all, 'lectures', studentId, from, to] as const,
  updates: (studentId: string) => [...parentKeys.all, 'updates', studentId] as const,
  receipt: (receiptId: string) => [...parentKeys.all, 'receipt', receiptId] as const,
  leave: (studentId: string) => [...parentKeys.all, 'leave', studentId] as const,
  leavePreview: (studentId: string, from: string, to: string) =>
    [...parentKeys.all, 'leavePreview', studentId, from, to] as const,
  dataRequests: (studentId: string) => [...parentKeys.all, 'dataRequests', studentId] as const,
  studentParents: (studentId: string) => ['studentParents', studentId] as const,
  findParents: (query: string) => ['findParents', query] as const,
};

/** The signed-in parent's children. */
export function useMyChildren() {
  const { state } = useSession();
  const parent = state.status === 'signedIn' && state.user.profile.role === 'parent';
  return useQuery({
    queryKey: parentKeys.children(),
    queryFn: parentApi.listMyChildren,
    enabled: parent,
  });
}

/**
 * The child the parent screens show: the one picked in the switcher, else
 * the first child. Null while loading or when no child is linked.
 */
export function useActiveChild(): {
  child: parentApi.Child | null;
  children: parentApi.Child[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const query = useMyChildren();
  const picked = useParentChild((s) => s.childId);
  const children = query.data ?? [];
  const child = children.find((c) => c.studentId === picked) ?? children[0] ?? null;
  return {
    child,
    children,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}

export function useChildLectures(studentId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: parentKeys.lectures(studentId ?? '', from, to),
    queryFn: () => parentApi.listChildLectures(studentId ?? '', from, to),
    enabled: studentId !== null,
  });
}

export function useChildUpdates(studentId: string | null) {
  return useQuery({
    queryKey: parentKeys.updates(studentId ?? ''),
    queryFn: () => parentApi.listChildUpdates(studentId ?? ''),
    enabled: studentId !== null,
  });
}

export function useChildReceipt(receiptId: string) {
  return useQuery({
    queryKey: parentKeys.receipt(receiptId),
    queryFn: () => parentApi.getChildReceipt(receiptId),
  });
}

export function useChildLeave(studentId: string | null) {
  return useQuery({
    queryKey: parentKeys.leave(studentId ?? ''),
    queryFn: () => parentApi.listChildLeave(studentId ?? ''),
    enabled: studentId !== null,
  });
}

export function useChildLeavePreview(
  studentId: string | null,
  from: string,
  to: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: parentKeys.leavePreview(studentId ?? '', from, to),
    queryFn: () => parentApi.previewChildLeave(studentId ?? '', from, to),
    enabled: enabled && studentId !== null,
  });
}

export function useRequestChildLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: parentApi.ChildLeaveInput) => parentApi.requestChildLeave(input),
    onSuccess: (_id, input) =>
      client.invalidateQueries({ queryKey: parentKeys.leave(input.studentId) }),
  });
}

export function useWithdrawChildLeave(studentId: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => parentApi.withdrawChildLeave(id),
    onSuccess: () => client.invalidateQueries({ queryKey: parentKeys.leave(studentId ?? '') }),
  });
}

export function useChildDataRequests(studentId: string | null) {
  return useQuery({
    queryKey: parentKeys.dataRequests(studentId ?? ''),
    queryFn: () => parentApi.listChildDataRequests(studentId ?? ''),
    enabled: studentId !== null,
  });
}

export function useAskChildDataRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      studentId: string;
      kind: parentApi.ChildDataRequest['kind'];
      note: string;
    }) => parentApi.askChildDataRequest(input),
    onSuccess: (_v, input) =>
      client.invalidateQueries({ queryKey: parentKeys.dataRequests(input.studentId) }),
  });
}

// Office side (student profile).

export function useStudentParents(studentId: string, enabled = true) {
  return useQuery({
    queryKey: parentKeys.studentParents(studentId),
    queryFn: () => parentApi.listStudentParents(studentId),
    enabled,
  });
}

export function useFindParents(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: parentKeys.findParents(q),
    queryFn: () => parentApi.findParents(q),
    enabled: q.length >= 3,
  });
}

export function useCreateParentLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: parentApi.NewParentLogin) => parentApi.createParentLogin(input),
    onSuccess: (_v, input) =>
      client.invalidateQueries({ queryKey: parentKeys.studentParents(input.studentId) }),
  });
}

export function useLinkParent(studentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { parentId: string; relation: parentApi.Relation }) =>
      parentApi.linkParent(input.parentId, studentId, input.relation),
    onSuccess: () => client.invalidateQueries({ queryKey: parentKeys.studentParents(studentId) }),
  });
}

export function useUnlinkParent(studentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (parentId: string) => parentApi.unlinkParent(parentId, studentId),
    onSuccess: () => client.invalidateQueries({ queryKey: parentKeys.studentParents(studentId) }),
  });
}
