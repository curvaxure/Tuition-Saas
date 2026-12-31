import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { Check, Megaphone, Pencil, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { FileViewer } from '@/components/files/FileViewer';
import { Button, Card, Heading, ListItem, Segmented, Text, useToast } from '@/components/ui';
import { ManagePage, type ManageDanger } from '@/features/setup/manage';
import { useStaffRights } from '@/features/auth/useStaffRights';
import { useWorkingBranch } from '@/features/setup/parts';
import { Eyebrow, PanelCard, TeacherPage, TwoColumns, useWide } from '@/features/teacher/parts';
import { formatDate, formatMoment, istDate } from '@/lib/dates';
import type { Announcement } from '@/services/announcementsApi';

import { AnnouncementComposer } from './Composer';
import { AnnouncementFeed, AnnouncementStatusLabel, useAudienceText, useMyId } from './parts';
import {
  useAnnouncements,
  useAnnouncementsRealtime,
  useDecideAnnouncement,
  useDeleteAnnouncement,
} from './queries';
import { rejectSchema, type RejectForm } from './schema';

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
  // View reads; writing a post needs Announcements at Edit (M5 levels).
  const canWrite = useStaffRights('announcements').edit;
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
      canAdd={canWrite}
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
