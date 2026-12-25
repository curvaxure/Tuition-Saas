import { router } from 'expo-router';
import { FileText, MessageCircleQuestion, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { FileUploader } from '@/components/files/FileUploader';
import { useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
  Button,
  Card,
  EmptyState,
  ListItem,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { DoubtRow } from '@/services/doubtsApi';

import { useAskDoubt, useDoubts } from './queries';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

export const DOUBT_MAX = 2000;

export const doubtPath = (section: ContentSection, id: string) =>
  ({ pathname: `/${section}/${CONTENT_FOLDER[section]}/doubt/[id]`, params: { id } }) as never;

/** Answered, waiting, or hidden by an Admin. */
export function DoubtStatus({ row }: { row: Pick<DoubtRow, 'answeredAt' | 'hidden'> }) {
  const { t } = useTranslation();
  if (row.hidden) return <StatusLabel status="cancelled" label={t('doubts.status.hidden')} />;
  return row.answeredAt ? (
    <StatusLabel status="marked" label={t('doubts.status.answered')} />
  ) : (
    <StatusLabel status="notYet" label={t('doubts.status.waiting')} />
  );
}

/** A text box with an optional photo or PDF, used to ask and to reply. */
export function DoubtComposer({
  branchId,
  label,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  branchId: string;
  label: string;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (body: string, fileId: string | null, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [body, setBody] = useState('');
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const [tooShort, setTooShort] = useState(false);
  const reset = () => {
    setBody('');
    setFile(null);
    setTooShort(false);
  };
  return (
    <View className="gap-3">
      <TextField
        label={label}
        value={body}
        onChangeText={(text) => {
          setBody(text);
          if (text.trim()) setTooShort(false);
        }}
        multiline
        maxLength={DOUBT_MAX}
        error={tooShort ? t('doubts.writeSomething') : undefined}
      />
      {file ? (
        <View className="flex-row items-center">
          <View className="min-w-0 flex-1">
            <ListItem icon={FileText} title={file.name} />
          </View>
          <Button
            label={t('announcements.removeFile')}
            icon={X}
            variant="ghost"
            onPress={() => setFile(null)}
          />
        </View>
      ) : null}
      <FileUploader
        target={{ area: 'doubt', branchId }}
        source="images"
        label={file ? t('doubts.replacePhoto') : t('doubts.addPhoto')}
        disabled={pending}
        onUploaded={(id, picked) => setFile({ id, name: picked.name })}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={submitLabel}
          loading={pending}
          onPress={() => {
            if (!body.trim()) {
              setTooShort(true);
              return;
            }
            onSubmit(body.trim(), file?.id ?? null, reset);
          }}
        />
        {onCancel ? (
          <Button
            label={t('fees.form.cancel')}
            variant="ghost"
            disabled={pending}
            onPress={onCancel}
          />
        ) : null}
      </View>
    </View>
  );
}

/** The Doubts tab of a subject page (flag `doubtForum`). Students ask; staff answer. */
export function DoubtsTab({
  section,
  target,
  readOnly,
}: {
  section: ContentSection;
  target: Target | null;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const list = useDoubts(target?.batchId ?? '', target?.subjectId ?? '');
  const ask = useAskDoubt();
  const askError = useSaveError(ask.error);
  const [asking, setAsking] = useState(false);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'waiting' | 'mine'>('all');
  const all = list.data ?? [];
  const rows = all.filter(
    (row) =>
      (show === 'all' ||
        (show === 'waiting' && row.answeredAt === null && !row.hidden) ||
        (show === 'mine' && row.mine)) &&
      matchesText(query, [row.body, row.studentName]),
  );
  const canAsk = section === 'student' && !readOnly && target !== null;

  return (
    <View className="w-full gap-3">
      {canAsk && !asking ? (
        <View className="flex-row">
          <Button
            label={t('doubts.ask')}
            icon={Plus}
            variant="secondary"
            onPress={() => setAsking(true)}
          />
        </View>
      ) : null}
      {asking && target ? (
        <Card className="w-full max-w-reading gap-3">
          <Text variant="heading">{t('doubts.askTitle')}</Text>
          <Text tone="secondary">{t('doubts.askHelp')}</Text>
          <DoubtComposer
            branchId={target.branchId}
            label={t('doubts.yourDoubt')}
            submitLabel={t('doubts.post')}
            pending={ask.isPending}
            error={askError}
            onCancel={() => setAsking(false)}
            onSubmit={(body, fileId, reset) =>
              ask.mutate(
                { batchId: target.batchId, subjectId: target.subjectId, body, fileId },
                {
                  onSuccess: () => {
                    reset();
                    setAsking(false);
                    toast.show(t('doubts.posted'), 'success');
                  },
                },
              )
            }
          />
        </Card>
      ) : null}
      {all.length > 1 ? (
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('doubts.searchHint')}
          filter={
            <FilterButton
              title={t('doubts.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all' as const, label: t('common.all') },
                { value: 'waiting' as const, label: t('doubts.waitingFilter') },
                ...(section === 'student'
                  ? [{ value: 'mine' as const, label: t('doubts.mine') }]
                  : []),
              ]}
            />
          }
        />
      ) : null}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState
            icon={MessageCircleQuestion}
            message={t(
              all.length
                ? 'common.noMatch'
                : section === 'student'
                  ? 'doubts.noneStudent'
                  : 'doubts.none',
            )}
          />
        ) : (
          <Card padded={false} className="w-full max-w-reading gap-0">
            {rows.map((row, index) => (
              <ListItem
                key={row.id}
                icon={MessageCircleQuestion}
                title={row.body}
                subtitle={[
                  row.mine ? t('doubts.you') : row.studentName || t('doubts.aStudent'),
                  formatMoment(row.createdAt),
                  t('doubts.replies', { count: row.replies }),
                  row.hasFile ? t('doubts.withPhoto') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                subtitleLines={2}
                right={<DoubtStatus row={row} />}
                onPress={() => router.push(doubtPath(section, row.id))}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}
