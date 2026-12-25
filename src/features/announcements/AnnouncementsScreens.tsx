import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { Check, Megaphone, Pencil, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { FileViewer } from '@/components/files/FileViewer';
import { Button, EmptyState, Heading, Segmented, Text, useToast } from '@/components/ui';
import { ManagePage, type ManageDanger } from '@/features/setup/manage';
import { useWorkingBranch } from '@/features/setup/parts';
import { formatMoment } from '@/lib/dates';
import type { Announcement } from '@/services/announcementsApi';

import { AnnouncementComposer } from './Composer';
import {
  AnnouncementCard,
  AnnouncementFeed,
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

type StaffPage = { kind: 'list'; key?: string } | { kind: 'compose'; item: Announcement | null };

/**
 * Office Announcements (canvas A-Announcements, A-Compose and W- boards):
 * every post of the branch in the manage template (list, details, edit,
 * delete), and the teachers' posts waiting for approval under their own
 * tab. Writing or changing a post opens the composer page.
 */
export function StaffAnnouncementsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { branchId, isSuperAdmin, loading } = useWorkingBranch();
  const [tab, setTab] = useState<StaffTab>(params.tab === 'approvals' ? 'approvals' : 'posts');
  const [page, setPage] = useState<StaffPage>({ kind: 'list' });
  const list = useAnnouncements(tab === 'approvals' ? 'pending' : null, branchId, !loading);
  const waiting = useAnnouncements('pending', branchId, !loading);
  const remove = useDeleteAnnouncement();
  const toast = useToast();
  const audience = useAudienceText();
  useAnnouncementsRealtime(!loading);
  const all = list.data ?? [];
  const waitingCount = waiting.data?.length ?? 0;
  const byId = (id: string) => all.find((row) => row.id === id);

  if (page.kind === 'compose') {
    const item = page.item;
    return (
      <AnnouncementComposer
        key={item?.id ?? 'new'}
        mode="admin"
        layout="page"
        item={item}
        branchId={branchId}
        isSuperAdmin={isSuperAdmin}
        onDone={() => setPage({ kind: 'list', key: item?.id })}
      />
    );
  }

  const statusText = (row: Announcement) =>
    row.status === 'scheduled'
      ? t('announcements.status.scheduled', {
          when: row.publishAt ? formatMoment(row.publishAt) : '',
        })
      : t(`announcements.status.${row.status}`);

  return (
    <ManagePage
      key={tab}
      labels={{
        add: t('announcements.add'),
        search: t('announcements.search'),
        count: t('announcements.count', { count: all.length }),
        name: t('announcements.title'),
        pickTitle: t('announcements.pickTitle'),
        pickBody: t('announcements.pickBody'),
        empty: tab === 'approvals' ? t('announcements.noneWaiting') : t('announcements.noneStaff'),
        noMatch: t('announcements.noMatch'),
      }}
      icon={Megaphone}
      iconTone="y"
      columns={[t('announcements.sendTo'), t('common.status'), t('announcements.body')]}
      rows={all.map((row) => ({
        key: row.id,
        title: row.title,
        subtitle: `${audience(row)} · ${statusText(row)}`,
        cells: [audience(row), statusText(row), row.body.replace(/\s+/g, ' ').slice(0, 60)],
      }))}
      pending={loading || list.isPending}
      error={list.isError}
      onRetry={() => void list.refetch()}
      nav={
        <Segmented
          label={t('announcements.show')}
          className="tablet:w-seg"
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
      }
      initialKey={page.key}
      onAdd={() => setPage({ kind: 'compose', item: null })}
      onEdit={(key) => setPage({ kind: 'compose', item: byId(key) ?? null })}
      detail={(key) => {
        const row = byId(key);
        if (!row) return null;
        return {
          title: row.title,
          subtitle: statusText(row),
          editable: row.canEdit,
          fields: [
            { label: t('announcements.sendTo'), value: audience(row) },
            {
              label: t('announcements.writtenBy'),
              value: t('announcements.byLine', {
                name: row.authorName,
                when: formatMoment(row.publishedAt ?? row.createdAt),
              }),
            },
            { label: t('announcements.body'), value: row.body },
          ],
          extra:
            row.fileId || (row.status === 'rejected' && row.rejectReason) || row.canDecide ? (
              <View className="gap-3">
                {row.fileId ? (
                  <FileViewer
                    fileId={row.fileId}
                    label={row.fileName ?? t('announcements.attachment')}
                  />
                ) : null}
                {row.status === 'rejected' && row.rejectReason ? (
                  <View className="gap-1">
                    <Text variant="small" tone="secondary">
                      {t('announcements.rejectReason')}
                    </Text>
                    <Text tone="error">{row.rejectReason}</Text>
                  </View>
                ) : null}
                {row.canDecide ? (
                  <ApprovalActions
                    row={row}
                    onEdit={() => setPage({ kind: 'compose', item: row })}
                  />
                ) : null}
              </View>
            ) : undefined,
        };
      }}
      danger={(key): ManageDanger | null => {
        const row = byId(key);
        if (!row || row.canDecide) return null;
        const published = row.status === 'published';
        if (published ? !(isSuperAdmin || row.branchId !== null) : !row.canEdit) return null;
        return {
          label: t('announcements.delete'),
          confirmTitle: t('setup.manage.deleteTitle', { name: row.title }),
          body: published ? t('announcements.deletePublishedBody') : t('announcements.deleteBody'),
          confirmLabel: t('announcements.delete'),
          run: () =>
            remove.mutateAsync(row.id).then(() => {
              toast.show(t('announcements.deleted'));
            }),
        };
      }}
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

type TeacherTab = 'feed' | 'mine';

/**
 * Teacher Announcements: the feed (posts to them), and their own posts
 * for their batches with where each one stands. A post waits for an
 * Admin before students see it.
 */
export function TeacherAnnouncementsScreen() {
  const { t } = useTranslation();
  const me = useMyId();
  const [tab, setTab] = useState<TeacherTab>('feed');
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<PostStatusFilter>('all');
  const list = useAnnouncements(null, null);
  useAnnouncementsRealtime();
  const all = list.data ?? [];
  const feed = all.filter((row) => row.status === 'published' && row.authorId !== me);
  const allMine = all.filter((row) => row.authorId === me);
  const mine = allMine.filter(
    (row) => (status === 'all' || row.status === status) && matchesAnnouncement(row, query),
  );

  return (
    <PageBody>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Heading variant="title">{t('announcements.title_staff')}</Heading>
        {editing ? null : (
          <Button
            label={t('announcements.write')}
            icon={Plus}
            onPress={() => {
              setTab('mine');
              setEditing({ item: null });
            }}
          />
        )}
      </View>
      {editing ? (
        <AnnouncementComposer
          key={editing.item?.id ?? 'new'}
          mode="teacher"
          item={editing.item}
          branchId={null}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <ChoiceChips
        label={t('announcements.show')}
        oneLine
        options={[
          { value: 'feed' as const, label: t('announcements.tabs.feed') },
          { value: 'mine' as const, label: t('announcements.tabs.mine') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'feed' ? (
        <AnnouncementFeed
          rows={feed}
          pending={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
          showAudience
        />
      ) : (
        <QueryView
          pending={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
        >
          {allMine.length > 1 ? (
            <PostFilters query={query} onQuery={setQuery} status={status} onStatus={setStatus} />
          ) : null}
          {mine.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              message={t(allMine.length ? 'common.noMatch' : 'announcements.noneMine')}
            />
          ) : (
            <View className="gap-4">
              {mine.map((row) => (
                <AnnouncementCard key={row.id} row={row} showStatus>
                  {row.canEdit ? (
                    <View className="flex-row">
                      <Button
                        label={
                          row.status === 'rejected'
                            ? t('announcements.fixAndSend')
                            : t('announcements.change')
                        }
                        icon={Pencil}
                        variant="secondary"
                        onPress={() => setEditing({ item: row })}
                      />
                    </View>
                  ) : null}
                </AnnouncementCard>
              ))}
            </View>
          )}
        </QueryView>
      )}
    </PageBody>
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
