import { Megaphone } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { FileViewer } from '@/components/files/FileViewer';
import { Card, EmptyState, StatusLabel, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { Announcement, AnnouncementStatus } from '@/services/announcementsApi';

/** The signed-in person's profile id (null while signed out). */
export function useMyId(): string | null {
  const { state } = useSession();
  return state.status === 'signedIn' ? state.user.profile.id : null;
}

/** "Pune · Class 9 · Students": where a post goes and who reads it. */
export function useAudienceText(): (row: Announcement) => string {
  const { t } = useTranslation();
  return (row) => {
    const where = row.batchName
      ? row.batchName
      : row.className
        ? `${row.branchName ?? ''} · ${row.className}`
        : (row.branchName ?? t('announcements.allBranches'));
    return `${where} · ${t(`announcements.who.${row.audienceRole}`)}`;
  };
}

/** A post's status in style B. */
export function AnnouncementStatusLabel({ row }: { row: Announcement }) {
  const { t } = useTranslation();
  switch (row.status) {
    case 'draft':
      return <StatusLabel status="notYet" label={t('announcements.status.draft')} />;
    case 'pending':
      return <StatusLabel status="pending" label={t('announcements.status.pending')} />;
    case 'scheduled':
      return (
        <StatusLabel
          status="upcoming"
          label={t('announcements.status.scheduled', {
            when: row.publishAt ? formatMoment(row.publishAt) : '',
          })}
        />
      );
    case 'rejected':
      return <StatusLabel status="rejected" label={t('announcements.status.rejected')} />;
    default:
      return <StatusLabel status="approved" label={t('announcements.status.published')} />;
  }
}

/** One post: title, who and when, message, attachment, then any actions. */
export function AnnouncementCard({
  row,
  showStatus = false,
  showAudience = true,
  children,
}: {
  row: Announcement;
  showStatus?: boolean;
  showAudience?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const audience = useAudienceText();
  const when = row.publishedAt ?? row.createdAt;
  return (
    <Card className="w-full max-w-reading gap-3">
      <View className="gap-1">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="bodyStrong" className="min-w-0 flex-1">
            {row.title}
          </Text>
          {showStatus ? <AnnouncementStatusLabel row={row} /> : null}
        </View>
        <Text variant="small" tone="secondary">
          {t('announcements.byLine', { name: row.authorName, when: formatMoment(when) })}
        </Text>
        {showAudience ? (
          <Text variant="small" tone="muted">
            {t('announcements.to', { audience: audience(row) })}
          </Text>
        ) : null}
      </View>
      <Text>{row.body}</Text>
      {row.fileId ? (
        <FileViewer fileId={row.fileId} label={row.fileName ?? t('announcements.attachment')} />
      ) : null}
      {row.status === 'rejected' && row.rejectReason ? (
        <View className="gap-1">
          <Text variant="small" tone="secondary">
            {t('announcements.rejectReason')}
          </Text>
          <Text tone="error">{row.rejectReason}</Text>
        </View>
      ) : null}
      {children}
    </Card>
  );
}

/** Published posts, newest first (student Updates and the teacher feed). */
const STATUSES: readonly AnnouncementStatus[] = [
  'draft',
  'pending',
  'scheduled',
  'published',
  'rejected',
];

export type PostStatusFilter = AnnouncementStatus | 'all';

/** Title, text, author, audience or attachment name. */
export function matchesAnnouncement(row: Announcement, query: string): boolean {
  return matchesText(query, [
    row.title,
    row.body,
    row.authorName,
    row.branchName,
    row.className,
    row.batchName,
    row.fileName,
  ]);
}

/** Search box, and a status pick for lists of one's own or all posts. */
export function PostFilters({
  query,
  onQuery,
  status,
  onStatus,
}: {
  query: string;
  onQuery: (text: string) => void;
  status?: PostStatusFilter;
  onStatus?: (value: PostStatusFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <ListSearch
      value={query}
      onChangeText={onQuery}
      hint={t('announcements.searchHint')}
      filter={
        status && onStatus ? (
          <FilterButton<PostStatusFilter>
            title={t('common.status')}
            value={status}
            onChange={onStatus}
            options={[
              { value: 'all', label: t('announcements.anyStatus') },
              ...STATUSES.map((value) => ({
                value,
                label: t(`announcements.statusFilter.${value}`),
              })),
            ]}
          />
        ) : undefined
      }
    />
  );
}

export function AnnouncementFeed({
  rows,
  pending,
  error,
  onRetry,
  showAudience,
}: {
  rows: Announcement[];
  pending: boolean;
  error: boolean;
  onRetry: () => void;
  showAudience: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const shown = rows.filter((row) => matchesAnnouncement(row, query));
  return (
    <QueryView pending={pending} error={error} onRetry={onRetry}>
      {rows.length > 1 ? <PostFilters query={query} onQuery={setQuery} /> : null}
      {shown.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          message={t(rows.length ? 'common.noMatch' : 'announcements.noneFeed')}
        />
      ) : (
        <View className="gap-4">
          {shown.map((row) => (
            <AnnouncementCard key={row.id} row={row} showAudience={showAudience} />
          ))}
        </View>
      )}
    </QueryView>
  );
}
