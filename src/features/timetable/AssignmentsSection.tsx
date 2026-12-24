import { zodResolver } from '@hookform/resolvers/zod';
import { UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import { FormCheckbox, FormDateField, FormSelect, useSaveError } from '@/components/formFields';
import { Button, Card, ListItem, Text, useToast } from '@/components/ui';
import { useTeachers } from '@/features/accounts/queries';
import { useSubjects } from '@/features/setup/queries';
import { formatDate, formatDateRange, toIsoDate } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch } from '@/services/setupApi';
import type { Assignment } from '@/services/timetableApi';

import { useAssignments, useRemoveAssignment, useSaveAssignment } from './queries';
import { assignmentSchema, type AssignmentForm } from './schema';

type Editing = { subjectId: string; assignment: Assignment | null } | null;

/**
 * Who teaches each subject of a batch, and from when to when. A lecture's
 * teacher needs an assignment covering its date (Unit 13).
 */
export function AssignmentsSection({
  batch,
  year,
  canEdit,
}: {
  batch: Batch;
  year: AcademicYear;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const subjects = useSubjects([batch.branchId]);
  const teachers = useTeachers(batch.branchId);
  const assignments = useAssignments(batch.id);
  const [editing, setEditing] = useState<Editing>(null);
  const today = toIsoDate(new Date());

  const batchSubjects = (subjects.data ?? []).filter((subject) =>
    batch.subjectIds.includes(subject.id),
  );
  const teacherName = (id: string) =>
    teachers.data?.find((teacher) => teacher.id === id)?.fullName ?? t('timetable.unknownTeacher');

  const when = (assignment: Assignment) => {
    const end = assignment.endsOn ?? year.endsOn;
    const range =
      assignment.endsOn === null
        ? t('timetable.assign.fromUntilYearEnd', { date: formatDate(assignment.startsOn) })
        : formatDateRange(assignment.startsOn, end);
    if (end < today) return `${range} · ${t('timetable.assign.ended')}`;
    if (assignment.startsOn > today) return `${range} · ${t('timetable.assign.upcoming')}`;
    return range;
  };

  return (
    <View className="gap-3">
      <SectionHeader title={t('timetable.assign.title')} />
      <Text tone="secondary">{t('timetable.assign.intro')}</Text>
      <QueryView
        pending={subjects.isPending || teachers.isPending || assignments.isPending}
        error={subjects.isError || teachers.isError || assignments.isError}
        onRetry={() => {
          void subjects.refetch();
          void teachers.refetch();
          void assignments.refetch();
        }}
      >
        {batchSubjects.length === 0 ? (
          <Text tone="muted">{t('timetable.assign.noSubjects')}</Text>
        ) : (
          batchSubjects.map((subject) => {
            const rows = (assignments.data ?? []).filter((row) => row.subjectId === subject.id);
            const open = editing?.subjectId === subject.id;
            return (
              <Card key={subject.id} padded={false} className="gap-0">
                <View className="flex-row flex-wrap items-center justify-between gap-2 px-4 pt-3">
                  <Text variant="bodyStrong">{subject.name}</Text>
                  {canEdit && !open ? (
                    <Button
                      label={t('timetable.assign.add')}
                      variant="ghost"
                      onPress={() => setEditing({ subjectId: subject.id, assignment: null })}
                    />
                  ) : null}
                </View>
                {rows.length === 0 && !open ? (
                  <Text tone="muted" className="px-4 pb-3 pt-1">
                    {t('timetable.assign.none')}
                  </Text>
                ) : null}
                {rows.map((row) => (
                  <ListItem
                    key={row.id}
                    icon={UserRound}
                    title={teacherName(row.teacherId)}
                    subtitle={when(row)}
                    onPress={
                      canEdit
                        ? () => setEditing({ subjectId: subject.id, assignment: row })
                        : undefined
                    }
                  />
                ))}
                {open && editing ? (
                  <View className="p-3">
                    <AssignmentEditor
                      key={editing.assignment?.id ?? 'new'}
                      batch={batch}
                      year={year}
                      subjectId={subject.id}
                      subjectName={subject.name}
                      assignment={editing.assignment}
                      onDone={() => setEditing(null)}
                    />
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </QueryView>
    </View>
  );
}

function AssignmentEditor({
  batch,
  year,
  subjectId,
  subjectName,
  assignment,
  onDone,
}: {
  batch: Batch;
  year: AcademicYear;
  subjectId: string;
  subjectName: string;
  assignment: Assignment | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const teachers = useTeachers(batch.branchId);
  const save = useSaveAssignment();
  const remove = useRemoveAssignment();
  const today = toIsoDate(new Date());
  const firstDay = today > year.startsOn && today <= year.endsOn ? today : year.startsOn;

  const { control, handleSubmit } = useForm<AssignmentForm>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      teacherId: assignment?.teacherId ?? '',
      startsOn: assignment?.startsOn ?? firstDay,
      untilYearEnd: assignment ? assignment.endsOn === null : true,
      endsOn: assignment?.endsOn ?? '',
    },
  });
  const untilYearEnd = useWatch({ control, name: 'untilYearEnd' });
  const saveError = useSaveError(save.error ?? remove.error);

  const options = (teachers.data ?? [])
    .filter(
      (teacher) =>
        teacher.id === assignment?.teacherId ||
        (teacher.status === 'active' && teacher.subjects.some((s) => s.id === subjectId)),
    )
    .map((teacher) => ({ value: teacher.id, label: teacher.fullName }));

  const onSave = handleSubmit((values) => {
    save.mutate(
      {
        id: assignment?.id ?? null,
        input: {
          teacherId: values.teacherId,
          batchId: batch.id,
          subjectId,
          startsOn: values.startsOn,
          endsOn: values.untilYearEnd ? null : values.endsOn,
        },
      },
      {
        onSuccess: () => {
          toast.show(t('setup.saved'), 'success');
          onDone();
        },
      },
    );
  });

  return (
    <EditorCard
      title={
        assignment
          ? t('timetable.assign.editTitle', { subject: subjectName })
          : t('timetable.assign.addTitle', { subject: subjectName })
      }
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      {assignment ? (
        <Text>
          {t('timetable.assign.teacher')}:{' '}
          {teachers.data?.find((teacher) => teacher.id === assignment.teacherId)?.fullName ?? ''}
        </Text>
      ) : options.length === 0 ? (
        <Text tone="muted">{t('timetable.assign.noTeachers', { subject: subjectName })}</Text>
      ) : (
        <FormSelect
          control={control}
          name="teacherId"
          label={t('timetable.assign.teacher')}
          options={options}
        />
      )}
      <View className="flex-row flex-wrap gap-3">
        <FormDateField
          control={control}
          name="startsOn"
          label={t('timetable.assign.startsOn')}
          min={year.startsOn}
          max={year.endsOn}
        />
        {untilYearEnd ? null : (
          <FormDateField
            control={control}
            name="endsOn"
            label={t('timetable.assign.endsOn')}
            min={year.startsOn}
            max={year.endsOn}
          />
        )}
      </View>
      <FormCheckbox
        control={control}
        name="untilYearEnd"
        label={t('timetable.assign.untilYearEnd', { date: formatDate(year.endsOn) })}
      />
      {assignment ? (
        <Button
          label={t('timetable.assign.remove')}
          variant="danger"
          loading={remove.isPending}
          disabled={save.isPending}
          onPress={() =>
            remove.mutate(assignment.id, {
              onSuccess: () => {
                toast.show(t('timetable.assign.removed'), 'success');
                onDone();
              },
            })
          }
        />
      ) : null}
    </EditorCard>
  );
}
