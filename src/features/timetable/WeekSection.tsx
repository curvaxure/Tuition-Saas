import { useState } from 'react';
import { todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch } from '@/services/setupApi';

import { LectureEditor, type EditorTarget } from './LectureEditor';
import { StaffWeek } from './StaffWeek';

/** The first day to show: today inside the year, else the year's first day. */
function firstDay(year: AcademicYear): string {
  const today = todayIst();
  return today < year.startsOn || today > year.endsOn ? year.startsOn : today;
}

/**
 * A batch's week for office staff (canvas A-Timetable, W-A-Timetable):
 * editors add a lecture (weekly or one-off) or tap one to change it;
 * others only look.
 */
export function WeekSection({
  batch,
  year,
  canEdit,
}: {
  batch: Batch;
  year: AcademicYear;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState<EditorTarget | null>(null);

  return (
    <StaffWeek
      batchId={batch.id}
      firstDay={firstDay(year)}
      onPressLecture={canEdit ? (lecture) => setEditing({ kind: 'lecture', lecture }) : undefined}
      onAdd={canEdit && !editing ? (day) => setEditing({ kind: 'new', date: day }) : undefined}
      above={
        editing ? (
          <LectureEditor
            key={editing.kind === 'new' ? `new-${editing.date}` : editing.lecture.id}
            batch={batch}
            year={year}
            target={editing}
            onDone={() => setEditing(null)}
          />
        ) : null
      }
    />
  );
}
