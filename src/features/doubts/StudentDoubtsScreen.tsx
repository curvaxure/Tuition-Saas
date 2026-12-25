import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MessageCircleQuestion, MessageSquarePlus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, EmptyState, ListItem } from '@/components/ui';
import { useContentSubjects } from '@/features/content/queries';
import { PageHeader, StudentBody, SubjectTile } from '@/features/student/parts';
import { formatDate, istDate } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useFeature } from '@/lib/useFeature';
import * as api from '@/services/doubtsApi';

import { DoubtStatus, doubtPath } from './DoubtsTab';
import { myDoubts } from './myDoubts';
import { doubtKeys } from './queries';
import { DoubtPane } from './StudentDoubtScreen';

/**
 * Doubts (canvas W-S-Doubts): "Ask a doubt" and every doubt the student
 * asked, in all subjects. Wide screens show the picked doubt's thread
 * beside the list; phones open the thread page (S-Doubt).
 */
export function StudentDoubtsScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('doubtForum');
  const wide = useBreakpoint() !== 'phone';
  const subjects = useContentSubjects(null, null, enabled);
  const subjectRows = subjects.data ?? [];
  const lists = useQueries({
    queries: subjectRows.map((subject) => ({
      queryKey: doubtKeys.list(subject.batchId, subject.subjectId),
      queryFn: () => api.listDoubts(subject.batchId, subject.subjectId),
    })),
  });
  const rows = myDoubts(
    subjectRows.map((subject, index) => ({
      subjectName: subject.subjectName,
      rows: lists[index]?.data,
    })),
  );
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = rows.find((row) => row.id === pickedId) ?? rows[0];
  const pending = subjects.isPending || lists.some((list) => list.isPending);
  const failed = subjects.isError || lists.some((list) => list.isError);

  if (!enabled) {
    return (
      <StudentBody reading>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </StudentBody>
    );
  }

  const list = (
    <View className={wide ? 'w-console-list gap-3' : 'gap-3'}>
      <Button
        label={t('doubts.ask')}
        icon={MessageSquarePlus}
        fullWidth
        onPress={() => router.push('/student/classroom/doubt/new' as never)}
      />
      {rows.length === 0 ? (
        <EmptyState icon={MessageCircleQuestion} message={t('doubts.noneStudent')} />
      ) : (
        <Card padded={false}>
          {rows.map((row, index) => (
            <ListItem
              key={row.id}
              left={<SubjectTile name={row.subjectName} size={36} />}
              title={row.body}
              subtitle={`${formatDate(istDate(row.createdAt))} · ${row.subjectName}`}
              right={<DoubtStatus row={row} />}
              divider={index > 0}
              onPress={() =>
                wide ? setPickedId(row.id) : router.push(doubtPath('student', row.id))
              }
              className={wide && row.id === picked?.id ? 'bg-accent-soft' : undefined}
            />
          ))}
        </Card>
      )}
    </View>
  );

  return (
    <StudentBody reading={!wide}>
      <PageHeader
        title={t('doubts.student.listTitle')}
        sub={t('doubts.student.listSub')}
        fallback={wide ? undefined : '/student/classroom'}
      />
      <QueryView
        pending={pending}
        error={failed}
        onRetry={() => {
          void subjects.refetch();
          lists.forEach((one) => void one.refetch());
        }}
      >
        {wide ? (
          <View className="flex-row items-start gap-4.5">
            {list}
            <View className="min-w-0 flex-1">
              {picked ? (
                <DoubtPane key={picked.id} id={picked.id} onDeleted={() => setPickedId(null)} />
              ) : null}
            </View>
          </View>
        ) : (
          list
        )}
      </QueryView>
    </StudentBody>
  );
}
