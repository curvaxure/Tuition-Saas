import { router } from 'expo-router';
import { FileCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, ListItem } from '@/components/ui';
import { Eyebrow, LinkText, PanelCard, useWide } from '@/features/teacher/parts';

import type { ToGradeRow } from '@/services/assignmentsApi';

import { useToGrade } from './queries';

const openAssignment = (id: string) =>
  router.push({ pathname: '/teacher/classes/assignment/[id]', params: { id } } as never);

/**
 * Teacher's Today: answers waiting for a grade, per assignment (canvas
 * T-Today "To grade": a card of rows with a Grade button; on the web a
 * panel). Hidden when none.
 */
export function ToGradeCard() {
  const { t } = useTranslation();
  const wide = useWide();
  const toGrade = useToGrade(true);
  const rows = toGrade.data ?? [];
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, row) => sum + row.waiting, 0);
  const all = () => router.push('/teacher/classes');
  const list = rows.map((row, index) => (
    <GradeRow key={row.assignmentId} row={row} divider={index > 0} />
  ));
  if (wide) {
    return (
      <PanelCard
        title={t('assignments.toGrade', { count: total })}
        right={<LinkText label={t('assignments.all')} onPress={all} />}
      >
        {list}
      </PanelCard>
    );
  }
  return (
    <>
      <Eyebrow
        title={t('assignments.toGrade', { count: total })}
        link={t('assignments.all')}
        onLink={all}
      />
      <Card padded={false}>{list}</Card>
    </>
  );
}

function GradeRow({ row, divider }: { row: ToGradeRow; divider: boolean }) {
  const { t } = useTranslation();
  return (
    <ListItem
      divider={divider}
      icon={FileCheck}
      iconTone="p"
      title={`${row.title} · ${row.batchName}`}
      subtitle={t('assignments.newAnswers', { count: row.waiting })}
      onPress={() => openAssignment(row.assignmentId)}
      right={
        <Button
          label={t('assignments.grade')}
          size="sm"
          variant="secondary"
          onPress={() => openAssignment(row.assignmentId)}
        />
      }
    />
  );
}
