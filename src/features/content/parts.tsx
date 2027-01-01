import type { TFunction } from 'i18next';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SubjectCard } from '@/components/SubjectArt';
import { Button, Text } from '@/components/ui';
import { formatDate, istDate } from '@/lib/dates';
import type { ContentSubject } from '@/services/contentApi';

/** "Delete" that asks once more before it deletes (inside editor cards). */
export function DeleteButton({
  label,
  question,
  deleting,
  onDelete,
}: {
  label: string;
  question: string;
  deleting: boolean;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button
        label={label}
        icon={Trash2}
        variant="ghost"
        align="start"
        onPress={() => setAsking(true)}
      />
    );
  }
  return (
    <View className="gap-2">
      <Text>{question}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('content.deleteYes')}
          variant="danger"
          loading={deleting}
          onPress={onDelete}
        />
        <Button label={t('setup.cancel')} variant="ghost" onPress={() => setAsking(false)} />
      </View>
    </View>
  );
}

/** "Rahul Deshmukh · 3 Dec 2026" */
export function byLine(name: string, at: string): string {
  return `${name} · ${formatDate(istDate(at))}`;
}

/** One Classroom-style card per batch and subject, with how much is there. */
export function SubjectList({
  subjects,
  showBatch,
  onOpen,
}: {
  subjects: readonly ContentSubject[];
  showBatch: boolean;
  onOpen: (subject: ContentSubject) => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-row flex-wrap gap-4">
      {subjects.map((subject) => {
        const total = subject.notes + subject.recordings + subject.classNotes;
        const detail =
          total === 0
            ? t('content.nothingYet')
            : t('content.counts', {
                notes: subject.notes,
                recordings: subject.recordings,
                classNotes: subject.classNotes,
              });
        const title = showBatch
          ? `${subject.subjectName} · ${subject.batchName}`
          : subject.subjectName;
        return (
          <SubjectCard
            key={`${subject.batchId}:${subject.subjectId}`}
            name={subject.subjectName}
            subtitle={showBatch ? subject.batchName : undefined}
            detail={detail}
            accessibilityLabel={`${title}. ${detail}`}
            onPress={() => onOpen(subject)}
          />
        );
      })}
    </View>
  );
}

/**
 * "3 notes · 1 video · 2 assignments" for a subject card or banner, each
 * count in its own singular or plural (R3L-1).
 */
export function contentCounts(
  t: TFunction,
  counts: { notes: number; recordings: number; assignments?: number; readOnly?: boolean },
): string {
  return [
    t('content.teacher.countNotes', { count: counts.notes }),
    t('content.teacher.countVideos', { count: counts.recordings }),
    counts.assignments === undefined
      ? null
      : t('content.teacher.countAssignments', { count: counts.assignments }),
    counts.readOnly ? t('content.teacher.readOnlyTag') : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
