import { router } from 'expo-router';
import { Pencil, Phone, UserRound, Wallet } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Card, Heading, ListItem, Text } from '@/components/ui';
import { PersonPhoto } from '@/features/office';
import { formatDate } from '@/lib/dates';
import type { StudentAccount } from '@/services/accountsApi';

import { FeeStateLabel, type FeeState } from './StudentFeeStatus';

const openProfile = (id: string, edit = false) =>
  router.push({
    pathname: '/staff/students/[id]',
    params: edit ? { id, edit: '1' } : { id },
  });

/** A small figure card (canvas W-A-Students: 12 padding, caption over the value). */
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card padded={false} className="min-w-0 flex-1 gap-0.5 p-3">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      {children}
    </Card>
  );
}

/**
 * The picked student beside the table (canvas W-A-Students): photo, name,
 * admission number and batch; Call parent and Edit; admitted on and fees;
 * the parent and the way to the fee history (the profile).
 */
export function StudentPanel({
  student,
  fee,
  canEdit,
}: {
  student: StudentAccount;
  fee: FeeState | null;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const phone = student.parentPhone.replace(/\s/g, '');
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <PersonPhoto name={student.fullName} fileId={student.avatarFileId} size="lg" soft={false} />
        <View className="min-w-0 flex-1">
          <Heading variant="heading" numberOfLines={2}>
            {student.fullName}
          </Heading>
          <Text mono className="text-small">
            {student.admissionNo}
          </Text>
          <Text variant="small" tone="muted">
            {student.batch?.name ?? t('accounts.students.noBatch')}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-3">
        {phone ? (
          <Button
            label={t('accounts.profile.callParent')}
            accessibilityLabel={t('accounts.profile.callParentA11y', {
              name: student.parentName,
              phone: student.parentPhone,
            })}
            icon={Phone}
            className="flex-1"
            onPress={() => void Linking.openURL(`tel:${phone}`)}
          />
        ) : null}
        {canEdit ? (
          <Button
            label={t('accounts.students.edit')}
            icon={Pencil}
            variant="outline"
            className="flex-1"
            onPress={() => openProfile(student.id, true)}
          />
        ) : null}
      </View>
      <View className="flex-row gap-3">
        <Figure label={t('accounts.studentFields.admittedOn')}>
          <Text variant="bodyStrong" numeric>
            {formatDate(student.admittedOn)}
          </Text>
        </Figure>
        <Figure label={t('accounts.students.col.fees')}>
          {fee ? (
            <FeeStateLabel state={fee} />
          ) : (
            <Text variant="bodyStrong" tone="muted">
              –
            </Text>
          )}
        </Figure>
      </View>
      <Card padded={false}>
        <ListItem
          icon={UserRound}
          iconTone="n"
          title={t('accounts.profile.parent')}
          subtitle={student.parentName || t('accounts.studentFields.notGiven')}
        />
        <ListItem
          icon={Wallet}
          iconTone="p"
          title={t('accounts.students.openProfile')}
          subtitle={t('accounts.students.openProfileHint')}
          divider
          onPress={() => openProfile(student.id)}
        />
      </Card>
    </Card>
  );
}
