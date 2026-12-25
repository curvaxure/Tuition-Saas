import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, FileText, Send, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  ChipGroup,
  Heading,
  Icon,
  ListItem,
  Segmented,
  Select,
  Text,
  useToast,
} from '@/components/ui';
import { DeleteButton } from '@/features/content/parts';
import { useContentSubjects } from '@/features/content/queries';
import { StickyBar, SubHeader } from '@/features/setup/manage';
import { useBatches, useClasses } from '@/features/setup/queries';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { toAppError } from '@/lib/errors';
import { addDays, formatIstTime, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import { formatBytes } from '@/lib/files';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type {
  Announcement,
  AnnouncementAction,
  Audience,
  AudienceRole,
} from '@/services/announcementsApi';

import { useAudienceReach, useDeleteAnnouncement, useSaveAnnouncement } from './queries';
import { SCHEDULE_TIMES, announcementSchema, type AnnouncementForm } from './schema';

type Where = 'all' | 'branch' | 'class' | 'batch';
type When = 'now' | 'schedule';

/** Where a saved post goes, for the picker. */
function whereOf(item: Announcement | null, branchId: string | null): Where {
  if (!item) return branchId ? 'branch' : 'all';
  if (item.batchId) return 'batch';
  if (item.classId) return 'class';
  return item.branchId ? 'branch' : 'all';
}

/** One hour from now, on the half hour (the first schedule offered). */
function nextSlot(): { on: string; time: string } {
  const at = new Date(Date.now() + 60 * 60 * 1000);
  const clock = istClock(at);
  const [hours = 0, minutes = 0] = clock.split(':').map(Number);
  const rounded =
    minutes === 0 ? clock : minutes <= 30 ? `${String(hours).padStart(2, '0')}:30` : null;
  if (rounded) return { on: istDate(at), time: rounded };
  if (hours === 23) return { on: addDays(istDate(at), 1), time: '00:00' };
  return { on: istDate(at), time: `${String(hours + 1).padStart(2, '0')}:00` };
}

interface HeldFile {
  id: string;
  name: string;
  size: number;
}

/**
 * Write or change a post. Admins (mode 'admin') pick the audience and
 * send now, schedule or keep a draft; "Edit then send" on a teacher's
 * waiting post sends it. Teachers (mode 'teacher') write for one of their
 * batches and send it for approval.
 */
export function AnnouncementComposer({
  mode,
  item,
  branchId,
  isSuperAdmin = false,
  layout = 'card',
  onDone,
}: {
  mode: 'admin' | 'teacher';
  /** Null writes a new post. */
  item: Announcement | null;
  /** Admin: the working branch (null = SuperAdmin with "All branches"). */
  branchId: string | null;
  isSuperAdmin?: boolean;
  /** page: a screen of its own (canvas A-Compose, office); card: inline (teachers). */
  layout?: 'card' | 'page';
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const save = useSaveAnnouncement();
  const remove = useDeleteAnnouncement();
  const saveError = useSaveError(save.error);
  const admin = mode === 'admin';
  const reviewing = admin && item?.status === 'pending';

  // A post keeps its branch; a new one uses the working branch.
  const postBranch = item ? item.branchId : branchId;
  const [where, setWhere] = useState<Where>(whereOf(item, postBranch));
  const [classId, setClassId] = useState(item?.classId ?? '');
  const [pickedBatch, setBatchId] = useState(item?.batchId ?? '');
  const [role, setRole] = useState<AudienceRole>(
    item?.audienceRole ?? (admin ? 'everyone' : 'students'),
  );
  const [when, setWhen] = useState<When>(item?.status === 'scheduled' ? 'schedule' : 'now');
  const [audienceError, setAudienceError] = useState(false);
  const [file, setFile] = useState<HeldFile | null>(
    item?.fileId ? { id: item.fileId, name: item.fileName ?? '', size: item.fileSize ?? 0 } : null,
  );

  const { year } = useActiveYear();
  const classes = useClasses(postBranch ? [postBranch] : []);
  const batches = useBatches(admin ? postBranch : null, year?.id);
  // Teachers: their batches, from the subjects they teach.
  const taught = useContentSubjects(null, null, !admin);
  const teacherBatches = [
    ...new Map(
      (taught.data ?? []).map((row) => [
        row.batchId,
        { id: row.batchId, name: row.batchName, branchId: row.branchId },
      ]),
    ).values(),
  ];
  // A teacher with one batch writes for it without picking.
  const batchId =
    pickedBatch || (!admin && teacherBatches.length === 1 ? (teacherBatches[0]?.id ?? '') : '');

  const audienceBranch = admin
    ? where === 'all'
      ? null
      : postBranch
    : (teacherBatches.find((batch) => batch.id === batchId)?.branchId ?? null);
  const audience: Audience = {
    branchId: audienceBranch,
    classId: where === 'class' && classId ? classId : null,
    batchId: (where === 'batch' || !admin) && batchId ? batchId : null,
    role: admin ? role : 'students',
  };
  const audienceReady = admin
    ? where === 'all' ||
      (postBranch !== null &&
        (where === 'branch' || (where === 'class' ? classId : batchId) !== ''))
    : batchId !== '';
  const reach = useAudienceReach(audience, audienceReady);

  const slot = nextSlot();
  const { control, handleSubmit } = useForm<
    AnnouncementForm,
    unknown,
    z.output<typeof announcementSchema>
  >({
    resolver: zodResolver(announcementSchema),
    defaultValues: {
      title: item?.title ?? '',
      body: item?.body ?? '',
      sendOn: item?.publishAt ? istDate(item.publishAt) : slot.on,
      sendTime: item?.publishAt ? istClock(item.publishAt) : slot.time,
    },
  });

  const run = (action: AnnouncementAction) =>
    void handleSubmit((values) => {
      if (!audienceReady) {
        setAudienceError(true);
        return;
      }
      save.mutate(
        {
          id: item?.id ?? null,
          ...audience,
          title: values.title,
          body: values.body,
          fileId: file?.id ?? null,
          action,
          publishAt: action === 'schedule' ? istInstant(values.sendOn, values.sendTime) : null,
        },
        {
          onSuccess: () => {
            toast.show(t(`announcements.done.${action}`), 'success');
            onDone();
          },
        },
      );
    })();

  const whereOptions: { value: Where; label: string }[] = [
    ...(isSuperAdmin ? [{ value: 'all' as const, label: t('announcements.where.all') }] : []),
    ...(postBranch
      ? [
          { value: 'branch' as const, label: t('announcements.where.branch') },
          { value: 'class' as const, label: t('announcements.where.class') },
          { value: 'batch' as const, label: t('announcements.where.batch') },
        ]
      : []),
  ];
  const primary: AnnouncementAction = admin
    ? when === 'schedule'
      ? 'schedule'
      : 'publish'
    : 'submit';
  const primaryLabel = reviewing
    ? t('announcements.sendApproved')
    : t(`announcements.action.${primary}`);

  const title = reviewing
    ? t('announcements.reviewTitle', { name: item.authorName })
    : item
      ? t('announcements.editTitle')
      : t('announcements.newTitle');

  const audienceBlock = admin ? (
    <View className="gap-4">
      {whereOptions.length > 1 ? (
        <ChipGroup
          label={t('announcements.whereLabel')}
          options={whereOptions}
          value={where}
          onChange={(value) => {
            setWhere(value);
            setAudienceError(false);
          }}
        />
      ) : null}
      {where === 'class' ? (
        <Select
          variant="field"
          label={t('announcements.class')}
          value={classId}
          onChange={(value) => {
            setClassId(value);
            setAudienceError(false);
          }}
          options={(classes.data ?? [])
            .filter((entry) => entry.isActive || entry.id === classId)
            .map((entry) => ({ value: entry.id, label: entry.name }))}
          placeholder={t('setup.batches.choose')}
        />
      ) : null}
      {where === 'batch' ? (
        <Select
          variant="field"
          label={t('announcements.batch')}
          value={batchId}
          onChange={(value) => {
            setBatchId(value);
            setAudienceError(false);
          }}
          options={(batches.data ?? [])
            .filter((entry) => entry.isActive || entry.id === batchId)
            .map((entry) => ({ value: entry.id, label: entry.name }))}
          placeholder={t('setup.batches.choose')}
        />
      ) : null}
      {/* Canvas A-Compose "Who gets it": filter chips. */}
      <ChipGroup
        label={t('announcements.whoLabel')}
        options={(['everyone', 'students', 'teachers'] as const).map((value) => ({
          value,
          label: t(`announcements.who.${value}`),
        }))}
        value={role}
        onChange={setRole}
      />
      {audienceError ? (
        <Text variant="small" tone="error" accessibilityRole="alert">
          {t('announcements.errors.audience')}
        </Text>
      ) : null}
    </View>
  ) : teacherBatches.length !== 1 ? (
    // Canvas T-Announcements / W-T-Announce: the teacher's batches as
    // filter chips under "To".
    <View className="gap-1.5">
      <Text variant="label" tone="secondary">
        {t('announcements.to_short')}
      </Text>
      <ChoiceChips
        label={t('announcements.batch')}
        options={teacherBatches.map((entry) => ({ value: entry.id, label: entry.name }))}
        value={batchId}
        onChange={(value) => {
          setBatchId(value);
          setAudienceError(false);
        }}
      />
      {audienceError ? (
        <Text variant="small" tone="error" accessibilityRole="alert">
          {t('announcements.errors.audience')}
        </Text>
      ) : null}
    </View>
  ) : null;

  const textFields = (
    <>
      <FormTextField
        control={control}
        name="title"
        label={t('announcements.title')}
        maxLength={120}
      />
      <FormTextField
        control={control}
        name="body"
        label={t('announcements.body')}
        multiline
        maxLength={4000}
      />
    </>
  );

  const attachment = (
    <View className="gap-2">
      <Text tone="secondary" className="font-semibold text-label">
        {t('announcements.attachment')}
      </Text>
      {file ? (
        <View className="flex-row items-center">
          <View className="min-w-0 flex-1">
            <ListItem icon={FileText} title={file.name} subtitle={formatBytes(file.size)} />
          </View>
          <Button
            label={t('announcements.removeFile')}
            icon={X}
            variant="ghost"
            onPress={() => setFile(null)}
          />
        </View>
      ) : null}
      {audienceBranch ? (
        <FileUploader
          target={{ area: 'announcement', branchId: audienceBranch }}
          label={file ? t('content.note.replace') : t('announcements.addFile')}
          disabled={save.isPending}
          onUploaded={(id, picked) => setFile({ id, name: picked.name, size: picked.size })}
        />
      ) : (
        <Text variant="small" tone="muted">
          {admin ? t('announcements.allBranchesNoFile') : t('announcements.pickBatchFirst')}
        </Text>
      )}
    </View>
  );

  const whenBlock =
    admin && !reviewing ? (
      <View className="gap-4">
        {/* Canvas "When": a segmented Now / Schedule. */}
        <View className="gap-1.5">
          <Text tone="secondary" className="font-semibold text-label">
            {t('announcements.whenLabel')}
          </Text>
          <Segmented
            label={t('announcements.whenLabel')}
            options={[
              { value: 'now' as const, label: t('announcements.when.now') },
              { value: 'schedule' as const, label: t('announcements.when.schedule') },
            ]}
            value={when}
            onChange={setWhen}
          />
        </View>
        {when === 'schedule' ? (
          <View className="gap-4 tablet:flex-row">
            <FormDateField
              control={control}
              name="sendOn"
              label={t('announcements.sendOn')}
              min={todayIst()}
              max={addDays(todayIst(), 60)}
            />
            <View className="tablet:flex-1">
              <FormSelect
                control={control}
                name="sendTime"
                label={t('announcements.sendTime')}
                options={SCHEDULE_TIMES.map((clock) => ({
                  value: clock,
                  label: formatIstTime(istInstant('2026-01-01', clock)),
                }))}
              />
            </View>
          </View>
        ) : null}
      </View>
    ) : null;

  // Canvas yellow note: how it goes out and how many people it reaches.
  const reachNote = (
    <Card tone="accentSoft" className="flex-row items-center gap-2.5">
      <Icon icon={admin ? Bell : Users} size={18} tone="warning" />
      <View className="min-w-0 flex-1">
        <Text variant="small" tone="secondary">
          {admin ? t('announcements.pushNote') : t('announcements.approvalHint')}
        </Text>
        {audienceReady && reach.data !== undefined ? (
          <Text variant="small" className="font-semibold">
            {t('announcements.reach', { count: reach.data })}
          </Text>
        ) : null}
      </View>
    </Card>
  );

  const errorLine = saveError ? (
    <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {saveError}
    </Text>
  ) : null;

  const deleteButton =
    item && !reviewing && !(admin && layout === 'page') ? (
      <DeleteButton
        label={t('announcements.delete')}
        question={t('announcements.deleteConfirm', { title: item.title })}
        deleting={remove.isPending}
        onDelete={() =>
          remove.mutate(item.id, {
            onSuccess: () => {
              toast.show(t('announcements.deleted'));
              onDone();
            },
            onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
          })
        }
      />
    ) : null;

  const draftButton = reviewing ? null : (
    <Button
      label={t('announcements.action.draft')}
      variant="outline"
      loading={save.isPending && save.variables?.action === 'draft'}
      disabled={save.isPending}
      onPress={() => run('draft')}
    />
  );
  const primaryButton = (
    <Button
      label={primaryLabel}
      icon={Send}
      size={wide ? 'md' : 'lg'}
      className={wide ? undefined : 'flex-1'}
      loading={save.isPending && save.variables?.action === primary}
      disabled={save.isPending}
      onPress={() => run(primary)}
    />
  );
  const fields = (
    <>
      {textFields}
      {audienceBlock}
      {attachment}
      {whenBlock}
      {reachNote}
      {errorLine}
    </>
  );

  if (layout === 'page' && !wide) {
    return (
      <View className="flex-1">
        <SubHeader title={title} icon={X} backLabel={t('setup.manage.closeForm')} onBack={onDone} />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="w-full gap-4 px-4 pb-7 pt-2"
        >
          {fields}
          {deleteButton}
        </ScrollView>
        <StickyBar>
          {draftButton}
          {primaryButton}
        </StickyBar>
      </View>
    );
  }

  const body = (
    <Card className="w-full max-w-reading gap-4">
      {layout === 'page' ? null : <Text variant={admin ? 'bodyStrong' : 'heading'}>{title}</Text>}
      {fields}
      <View className="flex-row flex-wrap justify-end gap-2.5">
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={save.isPending}
          onPress={onDone}
        />
        {draftButton}
        {primaryButton}
      </View>
      {deleteButton}
    </Card>
  );
  if (layout === 'page') {
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-content self-center gap-4 px-8 pb-10 pt-2"
      >
        <Heading variant="page">{title}</Heading>
        {body}
      </ScrollView>
    );
  }
  return body;
}
