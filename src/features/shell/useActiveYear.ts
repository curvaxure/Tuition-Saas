import { todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import { useScope } from '@/stores/scope';

import { useAcademicYears } from './queries';

/**
 * A year is past (read-only) once its end date has gone by; the next
 * year stays open for setup before it starts. Matches guard_past_year().
 */
export function yearIsPast(
  year: Pick<AcademicYear, 'endsOn'>,
  today: string = todayIst(),
): boolean {
  return year.endsOn < today;
}

/** The year staff screens show: the picked one, else the current one. */
export function useActiveYear() {
  const years = useAcademicYears();
  const yearId = useScope((state) => state.yearId);
  const list = years.data ?? [];
  const year = list.find((entry) => entry.id === yearId) ?? list.find((entry) => entry.isCurrent);
  return { year, years: list, isPastYear: year !== undefined && yearIsPast(year) };
}
