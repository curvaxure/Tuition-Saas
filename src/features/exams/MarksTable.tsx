import { FileDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Card, Icon, StatusLabel, Text, useToast } from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import { CardHead } from '@/features/student/parts';
import { cn } from '@/lib/cn';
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

/** Canvas `.tbl th`: 12 px bold upper case, muted, 10 / 14 padding, hairline under. */
function Head({
  label,
  right = false,
  wide = false,
}: {
  label: string;
  right?: boolean;
  wide?: boolean;
}) {
  return (
    <View className={cn('px-3.5 py-2.5', wide ? 'min-w-36 flex-1' : 'w-24', right && 'items-end')}>
      <Text
        tone="muted"
        className="font-bold text-caption uppercase tracking-eyebrow"
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/** Canvas `.tbl td`: 12 / 14 padding. */
function Cell({
  children,
  right = false,
  wide = false,
}: {
  children: React.ReactNode;
  right?: boolean;
  wide?: boolean;
}) {
  return (
    <View
      className={cn(
        'justify-center px-3.5 py-3',
        wide ? 'min-w-36 flex-1' : 'w-24',
        right && 'items-end',
      )}
    >
      {children}
    </View>
  );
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="min-w-full flex-col"
      >
        <View className="flex-row border-b border-default">
          <Head label={t('myExams.exam')} wide />
          {subjects.map((name) => (
            <Head key={name} label={name} right />
          ))}
          <Head label={t('myExams.total')} right />
          <Head label={t('myExams.reportCardHead')} wide />
        </View>
        {newest.map((exam, index) => {
          const total = examTotal(exam);
          const reportCard = exam.reportCardFileId;
          return (
            <View
              key={exam.examId}
              className={cn('flex-row', index < newest.length - 1 && 'border-b border-default')}
            >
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
            </View>
          );
        })}
      </ScrollView>
    </Card>
  );
}
