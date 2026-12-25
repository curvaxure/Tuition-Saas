import { Megaphone } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FileViewer } from '@/components/files/FileViewer';
import { Card, Chip, EmptyState, IconTile, Text } from '@/components/ui';
import { PageHeader, StudentBody } from '@/features/student/parts';
import { daysAgo, fromTeacher, postIcon } from '@/features/student/updates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Announcement } from '@/services/announcementsApi';

import { useAnnouncements } from './queries';

type From = 'all' | 'office' | 'teachers';

/**
 * A student's Updates (canvas S-Updates, W-S-Updates): All, From office
 * and From teachers, then each post as a card with its tile, who and
 * where it is from, when, the message and any file. No live updates for
 * students (invariant 9): the list refetches on open.
 */
export function StudentUpdatesScreen() {
  const { t } = useTranslation();
  const list = useAnnouncements('published', null);
  const [from, setFrom] = useState<From>('all');
  const rows = (list.data ?? []).filter(
    (row) => from === 'all' || (from === 'teachers') === fromTeacher(row),
  );
  return (
    <StudentBody reading>
      <PageHeader title={t('announcements.title_student')} fallback="/student" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2 py-0.5" accessibilityRole="radiogroup">
          {(['all', 'office', 'teachers'] as const).map((value) => (
            <Chip
              key={value}
              label={t(`announcements.student.${value}`)}
              selected={from === value}
              onPress={() => setFrom(value)}
            />
          ))}
        </View>
      </ScrollView>
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            message={t(
              list.data?.length ? 'announcements.student.noneFrom' : 'announcements.noneFeed',
            )}
          />
        ) : (
          rows.map((row) => <Post key={row.id} row={row} />)
        )}
      </QueryView>
    </StudentBody>
  );
}

const Post = memo(function Post({ row }: { row: Announcement }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { icon, tone } = postIcon(row);
  const who = fromTeacher(row) ? row.authorName : t(wide ? 'home.fromCentre' : 'home.fromOffice');
  const where = row.batchName ?? row.branchName ?? t('announcements.allBranches');
  const when = daysAgo(t, row.publishedAt ?? row.createdAt);
  return (
    <Card accessibilityRole="summary">
      <View className="flex-row items-center gap-2">
        <IconTile icon={icon} tone={tone} />
        <View className="min-w-0 flex-1">
          <Text className="font-bold">{row.title}</Text>
          <Text variant="caption" tone="muted">
            {[who, where, wide ? when.toLocaleLowerCase() : when].join(' · ')}
          </Text>
        </View>
      </View>
      <Text tone="secondary">{row.body}</Text>
      {row.fileId ? (
        <FileViewer fileId={row.fileId} label={row.fileName ?? t('announcements.attachment')} />
      ) : null}
    </Card>
  );
});
