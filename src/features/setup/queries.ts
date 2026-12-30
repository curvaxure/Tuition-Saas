import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { shellKeys } from '@/features/shell/queries';
import * as setupApi from '@/services/setupApi';

export const setupKeys = {
  all: ['setup'] as const,
  branches: () => [...setupKeys.all, 'branches'] as const,
  orgLogo: () => [...setupKeys.all, 'orgLogo'] as const,
  catalog: (table: setupApi.CatalogTable) => [...setupKeys.all, table] as const,
  rooms: (branchId: string) => [...setupKeys.all, 'rooms', branchId] as const,
  classes: (branchIds: readonly string[] | 'all') =>
    [...setupKeys.all, 'classes', branchIds] as const,
  subjects: (branchIds: readonly string[] | 'all') =>
    [...setupKeys.all, 'subjects', branchIds] as const,
  batches: (branchId: string, yearId: string) =>
    [...setupKeys.all, 'batches', branchId, yearId] as const,
  holidays: (branchId: string, yearId: string) =>
    [...setupKeys.all, 'holidays', branchId, yearId] as const,
};

// ---- reads ----------------------------------------------------------

export function useBranchDetails() {
  return useQuery({ queryKey: setupKeys.branches(), queryFn: setupApi.listBranchDetails });
}

export function useOrgLogo() {
  return useQuery({ queryKey: setupKeys.orgLogo(), queryFn: setupApi.getOrgLogo });
}

export function useCatalog(table: setupApi.CatalogTable) {
  return useQuery({
    queryKey: setupKeys.catalog(table),
    queryFn: () => setupApi.listCatalog(table),
  });
}

export function useRooms(branchId: string | null) {
  return useQuery({
    queryKey: setupKeys.rooms(branchId ?? ''),
    queryFn: () => setupApi.listRooms(branchId ?? ''),
    enabled: branchId !== null,
  });
}

/** Classes of these branches, or of every visible branch ('all'). */
export function useClasses(branchIds: readonly string[] | 'all') {
  return useQuery({
    queryKey: setupKeys.classes(branchIds),
    queryFn: () => setupApi.listClasses(branchIds === 'all' ? undefined : [...branchIds]),
  });
}

export function useSubjects(branchIds: readonly string[] | 'all') {
  return useQuery({
    queryKey: setupKeys.subjects(branchIds),
    queryFn: () => setupApi.listSubjects(branchIds === 'all' ? undefined : [...branchIds]),
  });
}

export function useBatches(branchId: string | null, yearId: string | undefined) {
  return useQuery({
    queryKey: setupKeys.batches(branchId ?? '', yearId ?? ''),
    queryFn: () => setupApi.listBatches(branchId ?? '', yearId ?? ''),
    enabled: branchId !== null && yearId !== undefined,
  });
}

export function useHolidays(branchId: string | null, yearId: string | undefined) {
  return useQuery({
    queryKey: setupKeys.holidays(branchId ?? '', yearId ?? ''),
    queryFn: () => setupApi.listHolidays(branchId ?? '', yearId ?? ''),
    enabled: branchId !== null && yearId !== undefined,
  });
}

// ---- writes ---------------------------------------------------------
// Each write invalidates only the lists it can change.

function useInvalidate() {
  const client = useQueryClient();
  return (...keys: readonly (readonly unknown[])[]) =>
    Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function useSaveBranch() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: setupApi.BranchInput }) =>
      setupApi.saveBranch(id, input),
    onSuccess: () => invalidate(setupKeys.branches(), shellKeys.branches()),
  });
}

export function useSetBranchLogo() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ branchId, fileId }: { branchId: string; fileId: string | null }) =>
      setupApi.setBranchLogo(branchId, fileId),
    onSuccess: () => invalidate(setupKeys.branches()),
  });
}

export function useSetOrgLogo() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (fileId: string | null) => setupApi.setOrgLogo(fileId),
    onSuccess: () => invalidate(setupKeys.orgLogo()),
  });
}

export function useSaveYear() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: setupApi.YearInput }) =>
      id ? setupApi.updateAcademicYear(id, input) : setupApi.addAcademicYear(input),
    onSuccess: () => invalidate(shellKeys.years()),
  });
}

export function useSetCurrentYear() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: setupApi.setCurrentYear,
    onSuccess: () => invalidate(shellKeys.years()),
  });
}

export function useSaveCatalogEntry(table: setupApi.CatalogTable) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string | null;
      input: { name: string; isActive: boolean };
    }) => setupApi.saveCatalogEntry(table, id, input),
    onSuccess: () => invalidate(setupKeys.catalog(table)),
  });
}

export function useSaveRoom(branchId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: setupApi.RoomInput }) =>
      setupApi.saveRoom(branchId, id, input),
    onSuccess: () => invalidate(setupKeys.rooms(branchId)),
  });
}

export function useApplyClass() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: setupApi.applyClass,
    onSuccess: () => invalidate([...setupKeys.all, 'classes'], [...setupKeys.all, 'batches']),
  });
}

export function useApplySubject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: setupApi.applySubject,
    onSuccess: () => invalidate([...setupKeys.all, 'subjects'], [...setupKeys.all, 'batches']),
  });
}

export function useSaveBatch(branchId: string, yearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: setupApi.BatchInput }) =>
      setupApi.saveBatch({ branchId, yearId }, id, input),
    onSuccess: () => invalidate(setupKeys.batches(branchId, yearId)),
  });
}

export function useClassStarts(branchId: string | null, yearId: string | undefined) {
  return useQuery({
    queryKey: [...setupKeys.batches(branchId ?? '', yearId ?? ''), 'classStarts'],
    queryFn: () => setupApi.listClassStarts(branchId ?? '', yearId ?? ''),
    enabled: branchId !== null && yearId !== undefined,
  });
}

export function useSaveClassStart(branchId: string, yearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ classId, startsOn }: { classId: string; startsOn: string | null }) =>
      setupApi.saveClassStart({ branchId, yearId }, classId, startsOn),
    onSuccess: () => invalidate(setupKeys.batches(branchId, yearId)),
  });
}

export function useSaveHoliday(branchId: string, yearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: setupApi.saveHoliday,
    onSuccess: () => invalidate(setupKeys.holidays(branchId, yearId)),
  });
}

export function useDeleteHolidays(branchId: string, yearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: setupApi.deleteHolidays,
    onSuccess: () => invalidate(setupKeys.holidays(branchId, yearId)),
  });
}
