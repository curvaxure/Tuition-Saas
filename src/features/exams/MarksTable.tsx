import { FileDown } from 'lucide-react-native';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { Card, Icon, StatusLabel, Text, useToast } from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import {
  CardHead,
  SimpleTable,
  TableCell as Cell,
  TableHead as Head,
} from '@/features/student/parts';
import { toAppError } from '@/lib/errors';
import type { ExamResult } from '@/services/examsApi';
import { openFile } from '@/services/openFile';

import { examTotal } from './schema';

/** Subject names in the order they first appear, newest exam first. */
function subjectColumns(exams: ExamResult[]): string[] {
  const names: string[] = [];
  for (const exam of exams) {
    for (const s of exam.subjects) if (!names.includes(s.subjectName)) names.push(s.subjectName);
  }
  return names;
}

/**
 * The marks of every exam in one table (canvas W-S-Exams "Marks" card):
 * a row per exam, newest first, a column per subject, the total and the
 * report card (a PDF link, or "Marks coming in" while not published).
 */
export function MarksTable({ exams }: { exams: ExamResult[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const newest = [...exams].reverse();
  const subjects = subjectColumns(newest);
  return (
    <Card padded={false}>
      <CardHead title={t('myExams.marks')} />
      <SimpleTable
        head={
          <>
            <Head label={t('myExams.exam')} wide />
            {subjects.map((name) => (
              <Head key={name} label={name} right />
            ))}
            <Head label={t('myExams.total')} right />
            <Head label={t('myExams.reportCardHead')} wide />
          </>
        }
        rows={newest.map((exam) => {
          const total = examTotal(exam);
          const reportCard = exam.reportCardFileId;
          return (
            <Fragment key={exam.examId}>
              <Cell wide>
                <Text className="font-bold" numberOfLines={1}>
                  {exam.name}
                </Text>
              </Cell>
              {subjects.map((name) => {
                const s = exam.subjects.find((row) => row.subjectName === name);
                return (
                  <Cell key={name} right>
                    <Text numeric tone={s?.absent ? 'muted' : 'primary'}>
                      {!s || (s.marks === null && !s.absent)
                        ? '—'
                        : s.absent
                          ? t('exams.absent')
                          : formatMarks(s.marks ?? 0)}
                    </Text>
                  </Cell>
                );
              })}
              <Cell right>
                <Text numeric>{total ? `${formatMarks(total.marks)} / ${total.max}` : '—'}</Text>
              </Cell>
              <Cell wide>
                {!exam.published ? (
                  <StatusLabel status="pending" label={t('myExams.comingIn')} />
                ) : reportCard ? (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('myExams.reportCardFor', { name: exam.name })}
                    onPress={() =>
                      openFile(reportCard).catch((error: unknown) =>
                        toast.show(t(toAppError(error).messageKey), 'error'),
                      )
                    }
                    hitSlop={8}
                    className="flex-row items-center gap-1.5 self-start"
                  >
                    <Icon icon={FileDown} size={16} tone="accent" />
                    <Text variant="label" tone="accent">
                      {t('myExams.pdf')}
                    </Text>
                  </Pressable>
                ) : (
                  <Text tone="muted">—</Text>
                )}
              </Cell>
            </Fragment>
          );
        })}
      />
    </Card>
  );
}
