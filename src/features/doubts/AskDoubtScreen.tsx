import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Info, Send, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  IconTile,
  ListItem,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { useContentSubjects } from '@/features/content/queries';
import { useSubjectTeachers } from '@/features/content/StudentClassroomScreen';
import { CardHead, Eyebrow, PageHeader, StickyBar, StudentBody } from '@/features/student/parts';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useFeature } from '@/lib/useFeature';

import { DOUBT_MAX, doubtPath } from './DoubtsTab';
import { useAskDoubt, useDoubts } from './queries';

/**
 * "Ask a doubt" (canvas S-DoubtNew, W-S-DoubtNew): pick the subject, write
 * the doubt, add a photo if it helps; doubts already answered in that
 * subject show first, so a student may find the answer before asking.
 */
export function AskDoubtScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const enabled = useFeature('doubtForum');
  const wide = useBreakpoint() !== 'phone';
  const params = useLocalSearchParams<{ batchId?: string; subjectId?: string }>();
  const subjects = useContentSubjects(null, null);
  const teachers = useSubjectTeachers();
  const rows = subjects.data ?? [];
  const [pickedId, setPickedId] = useState<string | null>(params.subjectId ?? null);
  const subject = rows.find((row) => row.subjectId === pickedId) ?? rows[0];
  const asked = useDoubts(subject?.batchId ?? '', subject?.subjectId ?? '', subject !== undefined);
  const answered = (asked.data ?? []).filter((row) => row.answeredAt !== null).slice(0, 3);
  const ask = useAskDoubt();
  const error = useSaveError(ask.error);
  const [body, setBody] = useState('');
  const [tooShort, setTooShort] = useState(false);
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const teacher = subject ? teachers.get(subject.subjectId) : undefined;
  const askLabel = teacher ? t('doubts.askTeacher', { name: teacher }) : t('doubts.post');

  const submit = () => {
    if (!subject) return;
    if (!body.trim()) {
      setTooShort(true);
      return;
    }
    ask.mutate(
      {
        batchId: subject.batchId,
        subjectId: subject.subjectId,
        body: body.trim(),
        fileId: file?.id ?? null,
      },
      {
        onSuccess: (id) => {
          toast.show(t('doubts.posted'), 'success');
          router.replace(doubtPath('student', id));
        },
      },
    );
  };

  if (!enabled) {
    return (
      <StudentBody reading>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </StudentBody>
    );
  }

  const header = <PageHeader title={t('doubts.ask')} fallback="/student/classroom" />;

  const form = (
    <View className="gap-3.5">
      <View
        className="gap-1.5"
        accessibilityRole="radiogroup"
        accessibilityLabel={t('common.subject')}
      >
        <Text variant="label" tone="secondary">
          {t('common.subject')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {rows.map((row) => (
            <Chip
              key={`${row.batchId}:${row.subjectId}`}
              label={row.subjectName}
              selected={row.subjectId === subject?.subjectId}
              onPress={() => setPickedId(row.subjectId)}
            />
          ))}
        </View>
      </View>
      <TextField
        label={t('doubts.yourDoubt')}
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
      {subject ? (
        <FileUploader
          target={{ area: 'doubt', branchId: subject.branchId }}
          source="images"
          label={file ? t('doubts.replacePhoto') : t('doubts.addPhoto')}
          disabled={ask.isPending}
          onUploaded={(id, picked) => setFile({ id, name: picked.name })}
        />
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );

  const alreadyAsked =
    answered.length > 0
      ? answered.map((row, index) => (
          <ListItem
            key={row.id}
            left={<IconTile icon={CircleCheck} tone="b" />}
            title={row.body}
            subtitle={t('doubts.answeredLine', { count: row.replies })}
            divider={index > 0}
            onPress={() => router.push(doubtPath('student', row.id))}
          />
        ))
      : null;

  const note = (
    <Card tone="accentSoft" className="flex-row items-center gap-2.5">
      <Icon icon={Info} size={20} tone="accent" />
      <Text variant="small" tone="secondary" className="flex-1">
        {t('doubts.whoSees', { batch: subject?.batchName ?? '' })}
      </Text>
    </Card>
  );

  return (
    <QueryView
      pending={subjects.isPending}
      error={subjects.isError}
      onRetry={() => void subjects.refetch()}
    >
      {wide ? (
        <StudentBody>
          {header}
          <View className="flex-row items-start gap-4.5">
            <Card className="min-w-0 flex-1 gap-3.5">
              <Text accessibilityRole="header" variant="heading">
                {t('doubts.yourDoubt')}
              </Text>
              {form}
              <View className="flex-row justify-end">
                <Button label={askLabel} icon={Send} loading={ask.isPending} onPress={submit} />
              </View>
            </Card>
            <View className="w-aside gap-4">
              {alreadyAsked ? (
                <Card padded={false}>
                  <CardHead title={t('doubts.alreadyAsked')} />
                  {alreadyAsked}
                </Card>
              ) : null}
              {note}
            </View>
          </View>
        </StudentBody>
      ) : (
        <View className="flex-1">
          <StudentBody reading>
            {header}
            {form}
            {alreadyAsked ? (
              <>
                <Eyebrow>{t('doubts.alreadyAsked')}</Eyebrow>
                <Card padded={false}>{alreadyAsked}</Card>
              </>
            ) : null}
            <Text variant="small" tone="muted">
              {t('doubts.whoSees', { batch: subject?.batchName ?? '' })}
            </Text>
          </StudentBody>
          <StickyBar>
            <Button
              label={askLabel}
              icon={Send}
              size="lg"
              className="flex-1"
              loading={ask.isPending}
              onPress={submit}
            />
          </StickyBar>
        </View>
      )}
    </QueryView>
  );
}
