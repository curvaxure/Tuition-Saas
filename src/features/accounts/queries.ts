import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as accountsApi from '@/services/accountsApi';
import type { StaffLevels } from '@/lib/staffLevels';
import { setStaffLevels } from '@/services/policiesApi';

import { USERNAME_PATTERN } from './schema';

export const accountKeys = {
  all: ['accounts'] as const,
  admins: () => [...accountKeys.all, 'admins'] as const,
  teachers: (branchId: string) => [...accountKeys.all, 'teachers', branchId] as const,
  students: (branchId: string) => [...accountKeys.all, 'students', branchId] as const,
  student: (id: string) => [...accountKeys.all, 'student', id] as const,
  headcounts: (branchId: string) => [...accountKeys.all, 'headcounts', branchId] as const,
  canManage: (id: string, action: string) => [...accountKeys.all, 'canManage', id, action] as const,
  username: (username: string) => ['usernameAvailable', username.trim().toLowerCase()] as const,
};

export function useAdmins() {
  return useQuery({ queryKey: accountKeys.admins(), queryFn: accountsApi.listAdmins });
}

export function useTeachers(branchId: string | null) {
  return useQuery({
    queryKey: accountKeys.teachers(branchId ?? ''),
    queryFn: () => accountsApi.listTeachers(branchId ?? ''),
    enabled: branchId !== null,
  });
}

export function useStudents(branchId: string | null) {
  return useQuery({
    queryKey: accountKeys.students(branchId ?? ''),
    queryFn: () => accountsApi.listStudents(branchId ?? ''),
    enabled: branchId !== null,
  });
}

export function useStudent(id: string) {
  return useQuery({ queryKey: accountKeys.student(id), queryFn: () => accountsApi.getStudent(id) });
}

/** Active students per batch, for the admission batch step. */
export function useBatchHeadcounts(branchId: string | null) {
  return useQuery({
    queryKey: accountKeys.headcounts(branchId ?? ''),
    queryFn: () => accountsApi.batchHeadcounts(branchId ?? ''),
    enabled: branchId !== null,
  });
}

export function useUpdateStudent() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: (input: { id: string; fullName: string; details: accountsApi.StudentDetails }) =>
      accountsApi.updateStudent(input.id, input.fullName, input.details),
    onSuccess: invalidate,
  });
}

/** Whether the caller may delete (or edit) this person; undefined while loading. */
export function useCanManage(id: string, action: 'edit' | 'delete') {
  const query = useQuery({
    queryKey: accountKeys.canManage(id, action),
    queryFn: () => accountsApi.canManagePerson(id, action),
  });
  return query.data;
}

/** Live "already taken" check; idle until the text has the username format. */
export function useUsernameAvailable(username: string) {
  const valid = USERNAME_PATTERN.test(username.trim());
  return useQuery({
    queryKey: accountKeys.username(username),
    queryFn: () => accountsApi.usernameAvailable(username.trim()),
    enabled: valid,
    staleTime: 10_000,
  });
}

function useInvalidateAccounts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: accountKeys.all });
}

export function useCreateAccount() {
  const invalidate = useInvalidateAccounts();
  return useMutation({ mutationFn: accountsApi.createAccount, onSuccess: invalidate });
}

/**
 * A new Admin or teacher, then their date of birth and address. If only the
 * second part fails the account still exists (its password must be shown),
 * so it is reported instead of thrown.
 */
export function useCreateStaff() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: async (input: {
      account: Parameters<typeof accountsApi.createAccount>[0];
      info: accountsApi.PersonInfo;
      /** Office staff only: their permission levels, saved right after. */
      levels?: StaffLevels;
    }) => {
      const account = await accountsApi.createAccount(input.account);
      let infoSaved = true;
      if (input.levels) {
        await setStaffLevels(account.user_id, input.levels).catch(() => {
          infoSaved = false;
        });
      }
      if (input.info.dateOfBirth || input.info.address.trim()) {
        await accountsApi.setPersonInfo(account.user_id, input.info).catch(() => {
          infoSaved = false;
        });
      }
      return { account, infoSaved };
    },
    onSuccess: invalidate,
  });
}

export function useSaveAdmin() {
  const invalidate = useInvalidateAccounts();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      details: { fullName: string; contactEmail: string; contactPhone: string };
      info: accountsApi.PersonInfo;
      levels: StaffLevels;
    }) => {
      await accountsApi.updatePersonDetails(input.id, input.details);
      await accountsApi.setPersonInfo(input.id, input.info);
      await setStaffLevels(input.id, input.levels);
    },
    onSuccess: () => {
      void invalidate();
      void client.invalidateQueries({ queryKey: ['policies', 'staffLevels'] });
    },
  });
}

/**
 * Saves the teacher editor. Order matters: new branches first (subjects
 * there need them), then subjects, then branches taken away (which also
 * drops that branch's subjects).
 */
export function useSaveTeacher() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      /** Null when unchanged (a shared teacher's details need every branch). */
      details: { fullName: string; contactEmail: string; contactPhone: string } | null;
      /** Date of birth and address; null when unchanged. */
      info: accountsApi.PersonInfo | null;
      /** This branch's pay from a month; null when unchanged. */
      pay: {
        branchId: string;
        month: string;
        payModel: accountsApi.PayModel;
        ratePaise: number;
      } | null;
      branches: { current: string[]; next: string[] } | null;
      subjects: { current: accountsApi.TeacherSubject[]; next: accountsApi.TeacherSubject[] };
    }) => {
      if (input.details) await accountsApi.updatePersonDetails(input.id, input.details);
      if (input.info) await accountsApi.setPersonInfo(input.id, input.info);
      if (input.pay) await accountsApi.setPayTerms({ userId: input.id, ...input.pay });
      const { current, next } = input.branches ?? { current: [], next: [] };
      for (const branchId of next.filter((b) => !current.includes(b))) {
        await accountsApi.addTeacherBranch(input.id, branchId);
      }
      const removed = current.filter((b) => !next.includes(b));
      await accountsApi.setTeacherSubjects(
        input.id,
        input.subjects.current.filter((s) => !removed.includes(s.branchId)),
        input.subjects.next.filter((s) => !removed.includes(s.branchId)),
      );
      for (const branchId of removed) {
        await accountsApi.removeTeacherBranch(input.id, branchId);
      }
    },
    onSuccess: invalidate,
  });
}

export function useFindTeacher() {
  return useMutation({ mutationFn: accountsApi.findTeacher });
}

/** Add a teacher to a branch, or take them off it. */
export function useTeacherBranch() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: ({ id, branchId, on }: { id: string; branchId: string; on: boolean }) =>
      on
        ? accountsApi.addTeacherBranch(id, branchId)
        : accountsApi.removeTeacherBranch(id, branchId),
    onSuccess: invalidate,
  });
}

export function useResetPassword() {
  return useMutation({ mutationFn: accountsApi.resetPassword });
}

export function useChangeUsername() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: ({ id, username }: { id: string; username: string }) =>
      accountsApi.changeUsername(id, username),
    onSuccess: invalidate,
  });
}

/** Deactivate, reactivate, delete or restore. */
export function usePersonStatus() {
  const invalidate = useInvalidateAccounts();
  return useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: 'deactivate' | 'reactivate' | 'delete' | 'restore';
    }) => {
      switch (action) {
        case 'deactivate':
          return accountsApi.setPersonActive(id, false);
        case 'reactivate':
          return accountsApi.setPersonActive(id, true);
        case 'delete':
          return accountsApi.deletePerson(id);
        case 'restore':
          return accountsApi.restorePerson(id);
      }
    },
    onSuccess: invalidate,
  });
}
