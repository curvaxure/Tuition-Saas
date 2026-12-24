import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch } from '@/services/setupApi';

import { LectureEditor, type EditorTarget } from './LectureEditor';
import { TimetableWeek } from './TimetableWeek';

/** The first day to show: today inside the year, else the year's first day. */
function firstDay(year: AcademicYear): string {
  const today = todayIst();
  return today < year.startsOn || today > year.endsOn ? year.startsOn : today;
}

/**
 * A batch's week for Admins: editors add a lecture (weekly or one-off) or
 * tap one to change it; others only look.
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
  const { t } = useTranslation();
  const [editing, setEditing] = useState<EditorTarget | null>(null);

  return (
    <TimetableWeek
      filter={{ batchId: batch.id }}
      firstDay={firstDay(year)}
      onPressLecture={canEdit ? (lecture) => setEditing({ kind: 'lecture', lecture }) : undefined}
      actions={(day) =>
        canEdit && !editing ? (
          <Button
            label={t('timetable.week.add')}
            variant="secondary"
            onPress={() => setEditing({ kind: 'new', date: day })}
          />
        ) : null
      }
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
