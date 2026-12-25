import { Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { PersonAvatar } from '@/components/files/PersonAvatar';
import {
  Card,
  Icon,
  ListItem,
  Menu,
  ProgressBar,
  Text,
  useMenuAnchor,
  useToast,
  type MenuItem,
} from '@/components/ui';
import { Eyebrow, PageHeader, StudentBody } from '@/features/student/parts';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { MyDetails } from '@/services/profileApi';

import { useMyDetails, useSetMyAvatar } from './queries';
import { useAvatarUpload } from './useAvatarUpload';

/**
 * The student's profile (canvas S-Profile): the 96 px photo with an ink
 * camera button for photo options, the name and "Student", then Studies
 * and Parent or guardian as rows, the personal details, and who to ask
 * for changes. Read-only; one reading column on wide screens.
 */
export function StudentProfileScreen() {
  const { t } = useTranslation();
  const details = useMyDetails();
  return (
    <StudentBody reading>
      <PageHeader title={t('profile.title')} fallback="/student/me" />
      <QueryView
        pending={details.isPending}
        error={details.isError}
        onRetry={() => void details.refetch()}
      >
        {details.data ? <ProfileBody me={details.data} /> : null}
      </QueryView>
    </StudentBody>
  );
}

type Row = { label: string; value: string | null | undefined };

/** Canvas `.card.flat` of `.row`s: the label as the title, the value under it. */
function Rows({ title, rows }: { title: string; rows: Row[] }) {
  const { t } = useTranslation();
  return (
    <>
      <Eyebrow>{title}</Eyebrow>
      <Card padded={false}>
        {rows.map((row, index) => (
          <ListItem
            key={row.label}
            title={row.label}
            subtitle={row.value && row.value.length > 0 ? row.value : t('profile.notGiven')}
            subtitleLines={3}
            divider={index > 0}
          />
        ))}
      </Card>
    </>
  );
}

function ProfileBody({ me }: { me: MyDetails }) {
  const { t } = useTranslation();
  const student = me.student;
  const field = (name: string) => t(`profile.fields.${name}` as never) as string;
  const day = (value: string | null | undefined) => (value ? formatDate(value) : null);
  return (
    <>
      <Identity me={me} />
      {student ? (
        <>
          <Rows
            title={t('profile.groups.studies')}
            rows={[
              { label: field('batch'), value: student.batch },
              { label: field('admissionNo'), value: student.admissionNo },
              { label: field('branch'), value: me.branches.join(', ') },
            ]}
          />
          <Rows
            title={t('profile.groups.parent')}
            rows={[
              { label: field('parentName'), value: student.parentName },
              { label: field('parentPhone'), value: student.parentPhone },
              { label: field('parentEmail'), value: student.parentEmail },
            ]}
          />
          <Rows
            title={t('profile.groups.personal')}
            rows={[
              { label: field('dateOfBirth'), value: day(student.dateOfBirth) },
              { label: field('school'), value: student.schoolName },
              { label: field('studentPhone'), value: student.studentPhone },
              { label: field('address'), value: student.address },
            ]}
          />
        </>
      ) : null}
      <Text variant="small" tone="muted" className="text-center">
        {t('profile.changeOthers')}
      </Text>
    </>
  );
}

/** Canvas S-Profile head: the photo with its ink camera button, name and role. */
function Identity({ me }: { me: MyDetails }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSetMyAvatar();
  const [menuOpen, setMenuOpen] = useState(false);
  const { ref, anchor, measure } = useMenuAnchor();

  const set = (fileId: string | null) =>
    save.mutate(fileId, {
      onSuccess: () =>
        toast.show(fileId ? t('profile.photoSaved') : t('profile.photoRemoved'), 'success'),
      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
    });
  const upload = useAvatarUpload(set, (key) => toast.show(t(key), 'error'));

  const items: MenuItem[] = [
    {
      key: 'change',
      label: me.avatarFileId ? t('profile.changePhoto') : t('profile.addPhoto'),
      icon: ImagePlus,
      onPress: () => void upload.choose(),
    },
    ...(me.avatarFileId
      ? [
          {
            key: 'remove',
            label: t('profile.removePhoto'),
            icon: Trash2,
            tone: 'danger' as const,
            onPress: () => set(null),
          },
        ]
      : []),
  ];
  const busy = upload.progress !== null || save.isPending;

  return (
    <View className="items-center gap-2.5 py-2">
      <View className="relative">
        <PersonAvatar name={me.fullName} fileId={me.avatarFileId} size="lg" />
        <View ref={ref} collapsable={false} className="absolute -bottom-1 -right-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('profile.photoOptions')}
            disabled={busy}
            hitSlop={5}
            onPress={() => {
              measure();
              setMenuOpen(true);
            }}
            className="h-9 w-9 items-center justify-center rounded-full bg-ink active:opacity-80"
          >
            <Icon icon={Camera} size={18} tone="onInk" />
          </Pressable>
        </View>
      </View>
      {upload.progress !== null ? (
        <View className="w-full max-w-form">
          <ProgressBar value={upload.progress} label={t('files.progress')} />
        </View>
      ) : null}
      <Text accessibilityRole="header" variant="title" className="text-center">
        {me.fullName}
      </Text>
      <Text variant="caption" tone="muted">
        {t(`profile.roles.${me.role}`)}
      </Text>
      <Menu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        anchor={anchor}
        title={t('profile.photoOptions')}
        items={items}
      />
    </View>
  );
}
