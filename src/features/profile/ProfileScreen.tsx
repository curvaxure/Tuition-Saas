import { EllipsisVertical, ImagePlus, Pencil, Trash2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { PersonAvatar } from '@/components/files/PersonAvatar';
import {
  Button,
  Card,
  Heading,
  IconButton,
  Menu,
  ProgressBar,
  Text,
  useMenuAnchor,
  useToast,
  type MenuItem,
} from '@/components/ui';
import { MyTeachingCard } from '@/features/policies/MyTeachingCard';
import { ageOn, formatDate, toIsoDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { MyDetails } from '@/services/profileApi';

import type en from '../../../locales/en.json';

import { EditMyDetails } from './EditMyDetails';
import { useMyDetails, useSetMyAvatar } from './queries';
import { useAvatarUpload } from './useAvatarUpload';

/**
 * My profile: who you are (photo, name, role, username) and your details,
 * read-only. The photo is changed from the button at the card's top right.
 * Two columns on wide screens.
 */
export function ProfileScreen() {
  const details = useMyDetails();
  const wide = useBreakpoint() !== 'phone';
  return (
    <PageBody>
      <QueryView
        pending={details.isPending}
        error={details.isError}
        onRetry={() => void details.refetch()}
      >
        {details.data ? (
          <View className={wide ? 'w-full flex-row items-start gap-6' : 'w-full gap-4'}>
            <View className={wide ? 'w-72 gap-4' : 'w-full'}>
              <IdentityCard me={details.data} />
              {wide ? <Summary me={details.data} stacked /> : null}
            </View>
            <View className={wide ? 'min-w-0 flex-1 gap-4' : 'w-full gap-4'}>
              <Details me={details.data} />
              {details.data.role === 'super_admin' ? <MyTeachingCard /> : null}
            </View>
          </View>
        ) : null}
      </QueryView>
    </PageBody>
  );
}

export function IdentityCard({ me }: { me: MyDetails }) {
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

  return (
    <Card className="relative items-center gap-3">
      <View ref={ref} collapsable={false} className="absolute right-1 top-1 z-10">
        <IconButton
          icon={EllipsisVertical}
          accessibilityLabel={t('profile.photoOptions')}
          disabled={upload.progress !== null || save.isPending}
          onPress={() => {
            measure();
            setMenuOpen(true);
          }}
        />
      </View>
      <PersonAvatar name={me.fullName} fileId={me.avatarFileId} className="h-24 w-24" />
      {upload.progress !== null ? (
        <View className="self-stretch">
          <ProgressBar value={upload.progress} label={t('files.progress')} />
        </View>
      ) : null}
      <View className="items-center gap-2 pt-2">
        <Heading variant="title" className="text-center">
          {me.fullName}
        </Heading>
        <View className="rounded-full bg-accent-soft px-3 py-1">
          <Text variant="caption" className="font-semibold">
            {t(`profile.roles.${me.role}`)}
          </Text>
        </View>
        <Text variant="small" tone="muted" mono>
          {me.username}
        </Text>
      </View>
      <Menu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        anchor={anchor}
        title={t('profile.photoOptions')}
        items={items}
      />
    </Card>
  );
}

/** A label above its value; two to a row on wide screens unless `stacked`. */
export function Field({
  label,
  value,
  stacked = false,
}: {
  label: string;
  value: string | null | undefined;
  stacked?: boolean;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone' && !stacked;
  const given = Boolean(value && value.length > 0);
  return (
    <View className={wide ? 'w-1/2 gap-0.5 py-2 pr-4' : 'w-full gap-0.5 py-2'}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text tone={given ? 'primary' : 'muted'}>{given ? value : t('profile.notGiven')}</Text>
    </View>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-2">
      <Heading variant="heading">{title}</Heading>
      <View className="flex-row flex-wrap">{children}</View>
    </Card>
  );
}

const day = (value: string | null | undefined) => (value ? formatDate(value) : null);

/**
 * Where they work or study. Under the identity card on wide screens, after
 * the other details on phones.
 */
function Summary({ me, stacked = false }: { me: MyDetails; stacked?: boolean }) {
  const { t } = useTranslation();
  const student = me.student;
  const field = (name: keyof (typeof en)['profile']['fields']) => t(`profile.fields.${name}`);
  if (student)
    return (
      <Group title={t('profile.groups.studies')}>
        <Field stacked={stacked} label={field('admissionNo')} value={student.admissionNo} />
        <Field stacked={stacked} label={field('batch')} value={student.batch} />
        <Field stacked={stacked} label={field('branch')} value={me.branches.join(', ')} />
        <Field stacked={stacked} label={field('admittedOn')} value={day(student.admittedOn)} />
      </Group>
    );
  return (
    <Group title={t('profile.groups.work')}>
      <Field
        stacked={stacked}
        label={field('branch')}
        value={me.role === 'super_admin' ? t('profile.allBranches') : me.branches.join(', ')}
      />
      <Field stacked={stacked} label={field('joinedOn')} value={day(me.joinedOn)} />
      {me.subjects ? (
        <Field stacked={stacked} label={field('subjects')} value={me.subjects.join(', ')} />
      ) : null}
    </Group>
  );
}

function Details({ me }: { me: MyDetails }) {
  const { t } = useTranslation();
  const student = me.student;
  const phone = useBreakpoint() === 'phone';
  const [editing, setEditing] = useState(false);
  const age = (dateOfBirth: string | null | undefined) =>
    dateOfBirth ? t('profile.years', { count: ageOn(dateOfBirth, toIsoDate(new Date())) }) : null;
  if (editing) return <EditMyDetails me={me} onDone={() => setEditing(false)} />;
  const field = (name: keyof (typeof en)['profile']['fields']) => t(`profile.fields.${name}`);
  return (
    <>
      {student ? (
        <>
          <Group title={t('profile.groups.personal')}>
            <Field label={field('dateOfBirth')} value={day(student.dateOfBirth)} />
            <Field label={field('age')} value={age(student.dateOfBirth)} />
            <Field label={field('school')} value={student.schoolName} />
            <Field label={field('studentPhone')} value={student.studentPhone} />
            <Field label={field('address')} value={student.address} />
          </Group>
          <Group title={t('profile.groups.parent')}>
            <Field label={field('parentName')} value={student.parentName} />
            <Field label={field('parentPhone')} value={student.parentPhone} />
            <Field label={field('parentEmail')} value={student.parentEmail} />
          </Group>
        </>
      ) : (
        <>
          <Group title={t('profile.groups.personal')}>
            <Field label={field('dateOfBirth')} value={day(me.dateOfBirth)} />
            <Field label={field('age')} value={age(me.dateOfBirth)} />
            <Field label={field('address')} value={me.address} />
          </Group>
          <Group title={t('profile.groups.contact')}>
            <Field label={field('phone')} value={me.contactPhone} />
            <Field label={field('email')} value={me.contactEmail} />
          </Group>
        </>
      )}
      {phone ? <Summary me={me} /> : null}
      {me.role === 'super_admin' ? (
        <Button
          label={t('profile.editDetails')}
          variant="secondary"
          icon={Pencil}
          onPress={() => setEditing(true)}
        />
      ) : (
        <Text variant="small" tone="muted">
          {me.role === 'admin' ? t('profile.changeAdmin') : t('profile.changeOthers')}
        </Text>
      )}
    </>
  );
}
