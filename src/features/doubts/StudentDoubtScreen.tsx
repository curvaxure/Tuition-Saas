import { router, useLocalSearchParams } from 'expo-router';
import { FileText, MessageSquarePlus, Send, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { useSaveError } from '@/components/formFields';
import { initials } from '@/components/ui/Avatar';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListItem,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { askDoubtPath } from '@/features/content/StudentSubjectContent';
import { DeleteButton } from '@/features/content/parts';
import { PageHeader, StickyBar, StudentBody, SubjectTile } from '@/features/student/parts';
import { cn } from '@/lib/cn';
import { formatDate, istDate } from '@/lib/dates';
import { toAppError, isGone } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useFeature } from '@/lib/useFeature';
import type { DoubtDetail, DoubtReply } from '@/services/doubtsApi';
import { openFile } from '@/services/openFile';

import { DOUBT_MAX, DoubtStatus, doubtPath } from './DoubtsTab';
import { useDeleteDoubt, useDoubt, useDoubts, useReplyDoubt } from './queries';

/**
 * One doubt as the student sees it (canvas S-Doubt; W-S-Doubts on wide
 * screens, with the subject's other doubts beside it): the question, the
 * answers as chat bubbles, and a reply bar for the student who asked.
 */
export function StudentDoubtScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('doubtForum');
  const wide = useBreakpoint() !== 'phone';
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const doubt = useDoubt(enabled ? id : '');
  const data = doubt.data;
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/student/classroom' as never);

  const thread = (
    <QueryView
      pending={doubt.isPending}
      error={doubt.isError}
      onRetry={() => void doubt.refetch()}
      gone={isGone(doubt.error)}
      onBack={goBack}
    >
      {data ? (
        <Thread doubt={data} onDeleted={goBack} />
      ) : (
        <EmptyState
          icon={X}
          message={t('doubts.notFound')}
          actionLabel={t('shell.back')}
          onAction={goBack}
        />
      )}
    </QueryView>
  );

  if (!enabled) {
    return (
      <StudentBody reading>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </StudentBody>
    );
  }

  return (
    <View className="flex-1">
      <StudentBody reading={!wide}>
        <PageHeader
          title={t('doubts.student.title')}
          sub={data?.subjectName}
          fallback="/student/classroom"
        />
        {wide && data ? (
          <View className="flex-row items-start gap-4.5">
            <SubjectDoubts doubt={data} />
            <View className="min-w-0 flex-1 gap-3.5">
              {thread}
              {data.canReply ? <ReplyBar doubt={data} inline /> : null}
            </View>
          </View>
        ) : (
          thread
        )}
      </StudentBody>
      {!wide && data?.canReply ? <ReplyBar doubt={data} /> : null}
    </View>
  );
}

/**
 * One doubt's thread with the reply box under it, for the wide Doubts page
 * (W-S-Doubts right column), where the list sits beside it.
 */
export function DoubtPane({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const { t } = useTranslation();
  const doubt = useDoubt(id);
  const data = doubt.data;
  return (
    <QueryView
      pending={doubt.isPending}
      error={doubt.isError}
      onRetry={() => void doubt.refetch()}
      gone={isGone(doubt.error)}
    >
      {data ? (
        <View className="gap-3.5">
          <Thread doubt={data} onDeleted={onDeleted} />
          {data.canReply ? <ReplyBar doubt={data} inline /> : null}
        </View>
      ) : (
        <EmptyState icon={X} message={t('doubts.notFound')} />
      )}
    </QueryView>
  );
}

/** W-S-Doubts left column: "Ask a doubt" and the subject's doubts. */
function SubjectDoubts({ doubt }: { doubt: DoubtDetail }) {
  const { t } = useTranslation();
  const list = useDoubts(doubt.batchId, doubt.subjectId);
  return (
    <View className="w-console-list gap-3">
      <Button
        label={t('doubts.ask')}
        icon={MessageSquarePlus}
        fullWidth
        onPress={() => router.push(askDoubtPath(doubt))}
      />
      <Card padded={false}>
        {(list.data ?? []).map((row, index) => (
          <ListItem
            key={row.id}
            left={<SubjectTile name={doubt.subjectName} size={36} />}
            title={row.body}
            subtitle={formatDate(istDate(row.createdAt))}
            right={<DoubtStatus row={row} />}
            divider={index > 0}
            onPress={() => router.replace(doubtPath('student', row.id))}
            className={row.id === doubt.id ? 'bg-accent-soft' : undefined}
          />
        ))}
      </Card>
    </View>
  );
}

function Thread({ doubt, onDeleted }: { doubt: DoubtDetail; onDeleted: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeleteDoubt();
  return (
    <View className="gap-3.5">
      <Card>
        <View className="flex-row items-start justify-between gap-2">
          <Text variant="heading" className="min-w-0 flex-1">
            {doubt.body}
          </Text>
          <DoubtStatus
            row={{ answeredAt: doubt.answeredAt, hidden: doubt.hiddenReason !== null }}
          />
        </View>
        <Text variant="small" tone="muted">
          {[
            doubt.mine ? t('doubts.youAsked') : doubt.studentName || t('doubts.aStudent'),
            formatDate(istDate(doubt.createdAt)),
            doubt.subjectName,
          ].join(' · ')}
        </Text>
        {doubt.hiddenReason !== null ? (
          <Banner
            tone="warning"
            message={t('doubts.hiddenBanner', { reason: doubt.hiddenReason })}
          />
        ) : null}
        {doubt.fileId ? <PhotoButton fileId={doubt.fileId} /> : null}
        {doubt.canDelete ? (
          <DeleteButton
            label={t('doubts.delete')}
            question={t('doubts.deleteConfirm')}
            deleting={remove.isPending}
            onDelete={() =>
              remove.mutate(doubt.id, {
                onSuccess: () => {
                  toast.show(t('content.deleted'));
                  onDeleted();
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              })
            }
          />
        ) : null}
      </Card>
      {doubt.replies
        .filter((reply) => reply.hiddenReason === null)
        .map((reply) => (
          <Bubble key={reply.id} reply={reply} doubt={doubt} />
        ))}
    </View>
  );
}

function PhotoButton({ fileId }: { fileId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <Button
      label={t('doubts.openPhoto')}
      icon={FileText}
      variant="ghost"
      size="sm"
      onPress={() =>
        openFile(fileId).catch((error: unknown) =>
          toast.show(t(toAppError(error).messageKey), 'error'),
        )
      }
    />
  );
}

/** A reply as a chat bubble: the student's own on the right in yellow, others on the left. */
const Bubble = memo(function Bubble({ reply, doubt }: { reply: DoubtReply; doubt: DoubtDetail }) {
  const { t } = useTranslation();
  const mine = reply.authorRole === 'student' && reply.authorId === doubt.studentId && doubt.mine;
  // The centre can hide classmates' names (policy doubts_without_names).
  const name = reply.authorName || t('doubts.aStudent');
  const who = mine
    ? t('doubts.you')
    : reply.authorRole === 'student'
      ? name
      : `${name} · ${t(reply.authorRole === 'teacher' ? 'doubts.roleTeacher' : 'doubts.roleAdmin')}`;
  return (
    <View className={cn('flex-row items-end gap-2.5', mine && 'flex-row-reverse')}>
      <View
        aria-hidden
        className={cn(
          'h-8 w-8 items-center justify-center rounded-full',
          mine ? 'bg-accent' : 'bg-accent-soft',
        )}
      >
        <Text variant="small" tone="onAccent" className="font-bold">
          {initials(name)}
        </Text>
      </View>
      <View
        className={cn(
          'max-w-bubble gap-0.5 rounded-card px-3.5 py-2.5',
          mine ? 'rounded-br-md bg-accent' : 'rounded-bl-md bg-subtle',
        )}
      >
        <Text variant="caption" tone={mine ? 'onAccent' : 'secondary'} className="font-bold">
          {who}
        </Text>
        <Text tone={mine ? 'onAccent' : 'primary'}>{reply.body}</Text>
        {reply.fileId ? <PhotoButton fileId={reply.fileId} /> : null}
      </View>
    </View>
  );
});

/** Canvas S-Doubt `.sticky`: "Write a reply" and the yellow send button; a photo can go with it. */
function ReplyBar({ doubt, inline = false }: { doubt: DoubtDetail; inline?: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const reply = useReplyDoubt();
  const error = useSaveError(reply.error);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const send = () => {
    if (!body.trim()) return;
    reply.mutate(
      { doubtId: doubt.id, body: body.trim(), fileId: file?.id ?? null },
      {
        onSuccess: () => {
          setBody('');
          setFile(null);
          toast.show(t('doubts.sent'), 'success');
        },
      },
    );
  };
  const row = (
    <View className="w-full gap-2">
      {file ? (
        <View className="flex-row items-center">
          <Text variant="small" tone="secondary" className="flex-1" numberOfLines={1}>
            {file.name}
          </Text>
          <IconButton
            icon={X}
            accessibilityLabel={t('announcements.removeFile')}
            onPress={() => setFile(null)}
          />
        </View>
      ) : null}
      {error ? (
        <Text variant="small" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row items-end gap-2.5">
        <View className="min-w-0 flex-1">
          <TextField
            label={t('doubts.studentReply')}
            placeholder={t('doubts.studentReply')}
            value={body}
            onChangeText={setBody}
            maxLength={DOUBT_MAX}
            multiline={inline}
          />
        </View>
        <Button
          label={t('doubts.send')}
          icon={Send}
          loading={reply.isPending}
          disabled={!body.trim()}
          onPress={send}
        />
      </View>
      <FileUploader
        target={{ area: 'doubt', branchId: doubt.branchId }}
        source="images"
        label={file ? t('doubts.replacePhoto') : t('doubts.addPhoto')}
        disabled={reply.isPending}
        onUploaded={(id, picked) => setFile({ id, name: picked.name })}
      />
    </View>
  );
  if (inline) return <Card>{row}</Card>;
  return <StickyBar>{row}</StickyBar>;
}
