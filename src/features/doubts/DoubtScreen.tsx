import { router, useLocalSearchParams } from 'expo-router';
import { Eye, EyeOff, FileText, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Banner, Button, Card, EmptyState, Text, TextField, useToast } from '@/components/ui';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { DeleteButton } from '@/features/content/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatMoment } from '@/lib/dates';
import { toAppError, isGone } from '@/lib/errors';
import { useFeature } from '@/lib/useFeature';
import type { DoubtDetail, DoubtReply } from '@/services/doubtsApi';
import { openFile } from '@/services/openFile';
import { useShellHeader } from '@/features/shell/shellHeader';

import { DoubtComposer, DoubtStatus } from './DoubtsTab';
import { useDeleteDoubt, useDoubt, useHideDoubt, useHideReply, useReplyDoubt } from './queries';

/**
 * One doubt with its answers. The subject's teachers and Academics Admins
 * answer; the student who asked can add to it; Academics Admins hide or
 * show it (or a reply) again with a reason.
 */
export function DoubtScreen({ section }: { section: ContentSection }) {
  const { t } = useTranslation();
  const enabled = useFeature('doubtForum');
  const { isPastYear } = useActiveYear();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const doubt = useDoubt(enabled ? id : '');
  const data = doubt.data;
  const home = `/${section}/${CONTENT_FOLDER[section]}`;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (data)
      router.replace({
        pathname: `${home}/[batchId]/[subjectId]`,
        params: { batchId: data.batchId, subjectId: data.subjectId },
      } as never);
    else router.replace(home as never);
  };
  const readOnly = section === 'staff' && isPastYear;
  // Canvas S-Doubt / T-Doubt .top: back, "Doubt", batch and subject.
  useShellHeader({
    title: t('doubts.detailTitle'),
    subtitle: data ? `${data.batchName} · ${data.subjectName}` : undefined,
    back: true,
    hideTabs: true,
  });

  return (
    <PageBody>
      {!enabled ? (
        <EmptyState icon={X} message={t('errors.featureOff')} />
      ) : (
        <QueryView
          pending={doubt.isPending}
          error={doubt.isError}
          onRetry={() => void doubt.refetch()}
          gone={isGone(doubt.error)}
          onBack={goBack}
        >
          {data ? (
            <View className="w-full max-w-reading gap-3">
              <DoubtThread doubt={data} readOnly={readOnly} onDeleted={goBack} />
            </View>
          ) : (
            <EmptyState
              icon={X}
              message={t('doubts.notFound')}
              actionLabel={t('shell.back')}
              onAction={goBack}
            />
          )}
        </QueryView>
      )}
    </PageBody>
  );
}

/**
 * The question, its answers and the reply box (also the right-hand side of
 * the teacher's web Doubts page, canvas W-T-Doubts).
 */
export function DoubtThread({
  doubt,
  readOnly = false,
  onDeleted,
}: {
  doubt: DoubtDetail;
  readOnly?: boolean;
  onDeleted: () => void;
}) {
  return (
    <>
      <Question doubt={doubt} readOnly={readOnly} onDeleted={onDeleted} />
      {doubt.replies.map((reply) => (
        <Reply key={reply.id} reply={reply} doubt={doubt} readOnly={readOnly} />
      ))}
      {doubt.canReply && !readOnly ? <ReplyBox doubt={doubt} /> : null}
    </>
  );
}

function OpenFile({ fileId, label }: { fileId: string; label: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <Button
      label={label}
      icon={FileText}
      variant="ghost"
      onPress={() =>
        openFile(fileId).catch((error: unknown) =>
          toast.show(t(toAppError(error).messageKey), 'error'),
        )
      }
    />
  );
}

/** Hide with a reason, or show again. Academics Admins only. */
function HideControl({
  hiddenReason,
  pending,
  onChange,
  what,
}: {
  hiddenReason: string | null;
  pending: boolean;
  onChange: (reason: string | null, done: () => void) => void;
  what: 'doubt' | 'reply';
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const short = reason.trim().length < 3;
  if (hiddenReason !== null)
    return (
      <View className="flex-row">
        <Button
          label={t('doubts.showAgain')}
          icon={Eye}
          variant="ghost"
          loading={pending}
          onPress={() => onChange(null, () => undefined)}
        />
      </View>
    );
  if (!open)
    return (
      <View className="flex-row">
        <Button
          label={t(what === 'doubt' ? 'doubts.hideDoubt' : 'doubts.hideReply')}
          icon={EyeOff}
          variant="ghost"
          onPress={() => setOpen(true)}
        />
      </View>
    );
  return (
    <View className="gap-2">
      <TextField
        label={t('doubts.hideReason')}
        value={reason}
        onChangeText={setReason}
        maxLength={300}
        hint={t('doubts.hideReasonHint')}
      />
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('doubts.hide')}
          icon={EyeOff}
          variant="danger"
          disabled={short}
          loading={pending}
          onPress={() =>
            onChange(reason.trim(), () => {
              setOpen(false);
              setReason('');
            })
          }
        />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={pending}
          onPress={() => setOpen(false)}
        />
      </View>
    </View>
  );
}

function Question({
  doubt,
  readOnly,
  onDeleted,
}: {
  doubt: DoubtDetail;
  readOnly: boolean;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const hide = useHideDoubt();
  const remove = useDeleteDoubt();
  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="small" tone="secondary">
            {[
              doubt.mine ? t('doubts.youAsked') : doubt.studentName || t('doubts.aStudent'),
              doubt.batchName,
              formatMoment(doubt.createdAt),
            ].join(' · ')}
          </Text>
        </View>
        <DoubtStatus row={{ answeredAt: doubt.answeredAt, hidden: doubt.hiddenReason !== null }} />
      </View>
      {doubt.hiddenReason !== null ? (
        <Banner tone="warning" message={t('doubts.hiddenBanner', { reason: doubt.hiddenReason })} />
      ) : null}
      <Text>{doubt.body}</Text>
      {doubt.fileId ? <OpenFile fileId={doubt.fileId} label={t('doubts.openPhoto')} /> : null}
      {doubt.canModerate && !readOnly ? (
        <HideControl
          what="doubt"
          hiddenReason={doubt.hiddenReason}
          pending={hide.isPending}
          onChange={(reason, done) =>
            hide.mutate(
              { id: doubt.id, reason },
              {
                onSuccess: () => {
                  done();
                  toast.show(t(reason ? 'doubts.hiddenToast' : 'doubts.shownToast'));
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      ) : null}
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
  );
}

function Reply({
  reply,
  doubt,
  readOnly,
}: {
  reply: DoubtReply;
  doubt: DoubtDetail;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const hide = useHideReply();
  const who =
    reply.authorRole === 'student'
      ? reply.authorId === doubt.studentId && doubt.mine
        ? t('doubts.you')
        : reply.authorName
      : t('doubts.staffName', {
          name: reply.authorName,
          role: t(reply.authorRole === 'teacher' ? 'doubts.roleTeacher' : 'doubts.roleAdmin'),
        });
  return (
    <Card className={reply.authorRole === 'student' ? 'gap-2' : 'gap-2 border-l-4 border-accent'}>
      <Text variant="small" tone="secondary">
        {who} · {formatMoment(reply.createdAt)}
      </Text>
      {reply.hiddenReason !== null ? (
        <Banner tone="warning" message={t('doubts.replyHidden', { reason: reply.hiddenReason })} />
      ) : null}
      <Text>{reply.body}</Text>
      {reply.fileId ? <OpenFile fileId={reply.fileId} label={t('doubts.openPhoto')} /> : null}
      {doubt.canModerate && !readOnly ? (
        <HideControl
          what="reply"
          hiddenReason={reply.hiddenReason}
          pending={hide.isPending}
          onChange={(reason, done) =>
            hide.mutate(
              { id: reply.id, reason },
              {
                onSuccess: () => {
                  done();
                  toast.show(t(reason ? 'doubts.hiddenToast' : 'doubts.shownToast'));
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      ) : null}
    </Card>
  );
}

function ReplyBox({ doubt }: { doubt: DoubtDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const reply = useReplyDoubt();
  const error = useSaveError(reply.error);
  return (
    <Card className="gap-3">
      <DoubtComposer
        branchId={doubt.branchId}
        label={doubt.mine ? t('doubts.addMore') : t('doubts.yourAnswer')}
        submitLabel={doubt.mine ? t('doubts.send') : t('doubts.sendAnswer')}
        pending={reply.isPending}
        error={error}
        onSubmit={(body, fileId, reset) =>
          reply.mutate(
            { doubtId: doubt.id, body, fileId },
            {
              onSuccess: () => {
                reset();
                toast.show(t('doubts.sent'), 'success');
              },
            },
          )
        }
      />
    </Card>
  );
}
