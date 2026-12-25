import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { Check, Inbox, Megaphone, Pencil, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Heading, ListItem, Text, useToast } from '@/components/ui';
import { DeleteButton } from '@/features/content/parts';
import { useWorkingBranch } from '@/features/setup/parts';
import { Eyebrow, PanelCard, TeacherPage, TwoColumns, useWide } from '@/features/teacher/parts';
import { formatDate, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { Announcement } from '@/services/announcementsApi';

import { AnnouncementComposer } from './Composer';
import {
  AnnouncementCard,
  AnnouncementFeed,
  AnnouncementStatusLabel,
  matchesAnnouncement,
  PostFilters,
  useAudienceText,
  useMyId,
  type PostStatusFilter,
} from './parts';
import {
  useAnnouncements,
  useAnnouncementsRealtime,
  useDecideAnnouncement,
  useDeleteAnnouncement,
} from './queries';
import { rejectSchema, type RejectForm } from './schema';

/** What the composer is open for: a new post, a saved one, or nothing. */
type Editing = { item: Announcement | null } | null;

// ---- Admin ------------------------------------------------------------

type StaffTab = 'posts' | 'approvals';

/**
 * Admin Announcements: every post of the branch with its status, and the
 * teachers' posts waiting for approval. Write, schedule, approve, edit
 * then send, reject with a reason.
 */
export function StaffAnnouncementsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { branchId, isSuperAdmin, loading } = useWorkingBranch();
  const [tab, setTab] = useState<StaffTab>(params.tab === 'approvals' ? 'approvals' : 'posts');
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<PostStatusFilter>('all');
  const list = useAnnouncements(tab === 'approvals' ? 'pending' : null, branchId, !loading);
  const waiting = useAnnouncements('pending', branchId, !loading);
  useAnnouncementsRealtime(!loading);
  const all = list.data ?? [];
  const rows = all.filter(
    (row) =>
      (tab === 'approvals' || status === 'all' || row.status === status) &&
      matchesAnnouncement(row, query),
  );
  const waitingCount = waiting.data?.length ?? 0;

  return (
    <PageBody>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Heading variant="title">{t('announcements.title_staff')}</Heading>
        {editing ? null : (
          <Button
            label={t('announcements.new')}
            icon={Plus}
            onPress={() => setEditing({ item: null })}
          />
        )}
      </View>
      {editing ? (
        <AnnouncementComposer
          key={editing.item?.id ?? 'new'}
          mode="admin"
          item={editing.item}
          branchId={branchId}
          isSuperAdmin={isSuperAdmin}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <ChoiceChips
        label={t('announcements.show')}
        oneLine
        options={[
          { value: 'posts' as const, label: t('announcements.tabs.posts') },
          {
            value: 'approvals' as const,
            label:
              waitingCount > 0
                ? t('announcements.tabs.approvalsCount', { count: waitingCount })
                : t('announcements.tabs.approvals'),
          },
        ]}
        value={tab}
        onChange={setTab}
      />
      <PostFilters
        query={query}
        onQuery={setQuery}
        status={tab === 'posts' ? status : undefined}
        onStatus={tab === 'posts' ? setStatus : undefined}
      />
      <QueryView
        pending={loading || list.isPending}
        error={list.isError}
        onRetry={() => void list.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={tab === 'approvals' ? Inbox : Megaphone}
            message={
              all.length
                ? t('common.noMatch')
                : tab === 'approvals'
                  ? t('announcements.noneWaiting')
                  : t('announcements.noneStaff')
            }
          />
        ) : (
          <View className="gap-4">
            {rows.map((row) => (
              <AnnouncementCard key={row.id} row={row} showStatus>
                {row.canDecide ? (
                  <ApprovalActions row={row} onEdit={() => setEditing({ item: row })} />
                ) : (
                  <StaffActions
                    row={row}
                    canDelete={
                      row.status === 'published' && (isSuperAdmin || row.branchId !== null)
                    }
                    onEdit={() => setEditing({ item: row })}
                  />
                )}
              </AnnouncementCard>
            ))}
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}

/** Change (unpublished posts) or delete (published ones). */
function StaffActions({
  row,
  canDelete,
  onEdit,
}: {
  row: Announcement;
  canDelete: boolean;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeleteAnnouncement();
  if (row.canEdit) {
    return (
      <View className="flex-row">
        <Button
          label={t('announcements.change')}
          icon={Pencil}
          variant="secondary"
          onPress={onEdit}
        />
      </View>
    );
  }
  if (!canDelete) return null;
  return (
    <DeleteButton
      label={t('announcements.delete')}
      question={t('announcements.deletePublishedConfirm', { title: row.title })}
      deleting={remove.isPending}
      onDelete={() =>
        remove.mutate(row.id, {
          onSuccess: () => toast.show(t('announcements.deleted')),
          onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
        })
      }
    />
  );
}

/** Approve, edit then send, or reject with a reason. */
function ApprovalActions({ row, onEdit }: { row: Announcement; onEdit: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const decide = useDecideAnnouncement();
  const error = useSaveError(decide.error);
  const [rejecting, setRejecting] = useState(false);
  const { control, handleSubmit } = useForm<RejectForm>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  });

  const approve = () =>
    decide.mutate(
      { id: row.id, approve: true, reason: '' },
      { onSuccess: () => toast.show(t('announcements.approvedToast'), 'success') },
    );
  const reject = () =>
    void handleSubmit((values) =>
      decide.mutate(
        { id: row.id, approve: false, reason: values.reason },
        { onSuccess: () => toast.show(t('announcements.rejectedToast')) },
      ),
    )();

  return (
    <View className="gap-3">
      {rejecting ? (
        <FormTextField
          control={control}
          name="reason"
          label={t('announcements.rejectReasonLabel')}
          hint={t('announcements.rejectReasonHint')}
          multiline
          maxLength={300}
        />
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {rejecting ? (
          <>
            <Button
              label={t('announcements.rejectSend')}
              icon={X}
              variant="danger"
              loading={decide.isPending}
              onPress={reject}
            />
            <Button
              label={t('setup.cancel')}
              variant="ghost"
              disabled={decide.isPending}
              onPress={() => setRejecting(false)}
            />
          </>
        ) : (
          <>
            <Button
              label={t('announcements.approve')}
              icon={Check}
              loading={decide.isPending}
              onPress={approve}
            />
            <Button
              label={t('announcements.editThenSend')}
              icon={Pencil}
              variant="secondary"
              disabled={decide.isPending}
              onPress={onEdit}
            />
            <Button
              label={t('announcements.reject')}
              icon={X}
              variant="ghost"
              disabled={decide.isPending}
              onPress={() => setRejecting(true)}
            />
          </>
        )}
      </View>
    </View>
  );
}

// ---- Teacher ----------------------------------------------------------

/**
 * Teacher Announcements (canvas T-Announcements, W-T-Announce): the
 * composer is always open at the top (title, message, the batch chips,
 * Send for approval); the teacher's own posts follow with their status
 * and the office's reason when one was sent back. Published posts from
 * the centre stay below them ("From your centre").
 */
export function TeacherAnnouncementsScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const me = useMyId();
  const [editing, setEditing] = useState<Announcement | null>(null);
  // A fresh composer after each send or cancel.
  const [round, setRound] = useState(0);
  const list = useAnnouncements(null, null);
  useAnnouncementsRealtime();
  const all = list.data ?? [];
  const feed = all.filter((row) => row.status === 'published' && row.authorId !== me);
  const mine = all.filter((row) => row.authorId === me);

  const composer = (
    <AnnouncementComposer
      key={editing?.id ?? `new-${round}`}
      mode="teacher"
      item={editing}
      branchId={null}
      onDone={() => {
        setEditing(null);
        setRound((value) => value + 1);
      }}
    />
  );
  const posts =
    mine.length === 0 ? (
      <Card>
        <Text variant="small" tone="muted">
          {t('announcements.noneMine')}
        </Text>
      </Card>
    ) : wide ? (
      <PanelCard title={t('announcements.teacher.sent')}>
        {mine.map((row) => (
          <SentRow
            key={row.id}
            row={row}
            onEdit={row.canEdit ? () => setEditing(row) : undefined}
          />
        ))}
      </PanelCard>
    ) : (
      mine.map((row) => (
        <PostCard key={row.id} row={row} onEdit={row.canEdit ? () => setEditing(row) : undefined} />
      ))
    );
  const fromCentre = (
    <>
      <Eyebrow title={t('announcements.teacher.fromCentre')} />
      <AnnouncementFeed
        rows={feed}
        pending={list.isPending}
        error={list.isError}
        onRetry={() => void list.refetch()}
        showAudience
      />
    </>
  );

  return (
    <TeacherPage>
      {wide ? (
        <>
          <Text variant="small" tone="muted" className="font-medium">
            {t('announcements.teacher.approvalNote')}
          </Text>
          <TwoColumns
            main={
              <>
                {composer}
                {fromCentre}
              </>
            }
            side={
              <QueryView
                pending={list.isPending}
                error={list.isError}
                onRetry={() => void list.refetch()}
              >
                {posts}
              </QueryView>
            }
          />
        </>
      ) : (
        <>
          {composer}
          <Eyebrow title={t('announcements.teacher.yourPosts')} />
          <QueryView
            pending={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {posts}
          </QueryView>
          {fromCentre}
        </>
      )}
    </TeacherPage>
  );
}

/** "9A Maths · 13 Dec": where a post went and when. */
function usePostLine(): (row: Announcement) => string {
  const audience = useAudienceText();
  return (row) =>
    `${audience(row).split(' · ')[0] ?? ''} · ${formatDate(istDate(row.publishedAt ?? row.createdAt))}`;
}

/** Phone: one post as a card (canvas T-Announcements .card). */
function PostCard({ row, onEdit }: { row: Announcement; onEdit?: () => void }) {
  const { t } = useTranslation();
  const line = usePostLine();
  return (
    <Card className="gap-1">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="bodyStrong" className="min-w-0 flex-1 font-bold" numberOfLines={2}>
          {row.title}
        </Text>
        <AnnouncementStatusLabel row={row} />
      </View>
      <Text variant="small" tone="muted">
        {line(row)}
      </Text>
      {row.status === 'rejected' && row.rejectReason ? (
        <Text variant="small" tone="secondary">
          {t('announcements.teacher.officeSaid', { reason: row.rejectReason })}
        </Text>
      ) : null}
      {onEdit ? (
        <View className="mt-2 flex-row">
          <Button
            label={
              row.status === 'rejected' ? t('announcements.fixAndSend') : t('announcements.change')
            }
            icon={Pencil}
            variant="secondary"
            size="sm"
            onPress={onEdit}
          />
        </View>
      ) : null}
    </Card>
  );
}

/** Web: one post as a row of the Sent card (canvas W-T-Announce .row). */
function SentRow({ row, onEdit }: { row: Announcement; onEdit?: () => void }) {
  const { t } = useTranslation();
  const line = usePostLine();
  return (
    <View className="border-t border-default">
      <ListItem
        icon={Megaphone}
        iconTone="y"
        title={row.title}
        subtitle={line(row)}
        right={<AnnouncementStatusLabel row={row} />}
        onPress={onEdit}
        accessibilityHint={
          onEdit
            ? row.status === 'rejected'
              ? t('announcements.fixAndSend')
              : t('announcements.change')
            : undefined
        }
      />
      {row.status === 'rejected' && row.rejectReason ? (
        <Text variant="small" tone="secondary" className="px-4 pb-3">
          {t('announcements.teacher.officeSaid', { reason: row.rejectReason })}
        </Text>
      ) : null}
    </View>
  );
}

// ---- Student ----------------------------------------------------------

/** Student Updates: posts to their branch, class or batch, newest first. */
export function StudentAnnouncementsScreen() {
  const { t } = useTranslation();
  // No live updates for students (invariant 9): the list refetches on open.
  const list = useAnnouncements('published', null);
  return (
    <PageBody>
      <Heading variant="title">{t('announcements.title_student')}</Heading>
      <AnnouncementFeed
        rows={list.data ?? []}
        pending={list.isPending}
        error={list.isError}
        onRetry={() => void list.refetch()}
        showAudience={false}
      />
    </PageBody>
  );
}
