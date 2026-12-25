import {
  BookOpen,
  Building2,
  ChevronLeft,
  Mail,
  Pencil,
  Phone,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Card, Heading, ListItem, Text } from '@/components/ui';
import { PersonPhoto } from '@/features/office';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { TeacherAccount } from '@/services/accountsApi';

import { PersonStatusLabel } from './AdminsScreen';

export interface TeacherFacts {
  subjects: string;
  branches: string;
  pay: string;
}

/**
 * A teacher, opened in place from the Teachers list (canvas
 * A-TeacherProfile, W-A-TeacherProfile): photo, name, subjects and
 * branches, status; Call and Edit; the details rows and the account
 * actions.
 */
export function TeacherProfile({
  teacher,
  facts,
  onBack,
  onEdit,
  account,
}: {
  teacher: TeacherAccount;
  facts: TeacherFacts;
  onBack: () => void;
  onEdit?: () => void;
  /** Reset password, deactivate, delete or take off the branch. */
  account?: ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const phone = (teacher.contactPhone ?? '').replace(/\s/g, '');
  const call = phone ? (
    <Button
      label={t('accounts.teachers.call')}
      accessibilityLabel={t('accounts.teachers.callA11y', {
        name: teacher.fullName,
        phone: teacher.contactPhone,
      })}
      icon={Phone}
      variant={wide ? 'outline' : 'primary'}
      className={wide ? undefined : 'flex-1'}
      onPress={() => void Linking.openURL(`tel:${phone}`)}
    />
  ) : null;
  const edit = onEdit ? (
    <Button
      label={t('accounts.students.edit')}
      icon={Pencil}
      variant={wide ? 'primary' : 'outline'}
      className={wide ? undefined : 'flex-1'}
      onPress={onEdit}
    />
  ) : null;
  const line = [facts.subjects, wide ? facts.branches : null].filter(Boolean).join(' · ');

  const head = (
    <View className="min-w-0 flex-1 gap-0.5">
      <Heading variant="heading" className={wide ? 'text-plan' : undefined}>
        {teacher.fullName}
      </Heading>
      {line ? (
        <Text variant="small" tone="muted">
          {line}
        </Text>
      ) : null}
      <PersonStatusLabel status={teacher.status} />
    </View>
  );

  const details = (
    <Card padded={false}>
      {facts.pay ? (
        <ListItem
          icon={Wallet}
          iconTone="g"
          title={t('accounts.teachers.payModel')}
          subtitle={facts.pay}
        />
      ) : null}
      <ListItem
        icon={Building2}
        iconTone="n"
        title={t('accounts.teachers.branches')}
        subtitle={facts.branches || '–'}
        divider={Boolean(facts.pay)}
      />
      <ListItem
        icon={BookOpen}
        iconTone="y"
        title={t('accounts.teachers.subjectsAll')}
        subtitle={facts.subjects || t('accounts.teachers.noneYet')}
        subtitleLines={2}
        divider
      />
      <ListItem
        icon={UserRound}
        iconTone="n"
        title={t('accounts.username.label')}
        subtitle={teacher.username}
        divider
      />
      {teacher.contactPhone ? (
        <ListItem
          icon={Phone}
          iconTone="n"
          title={t('accounts.fields.phone')}
          subtitle={teacher.contactPhone}
          divider
        />
      ) : null}
      {teacher.contactEmail ? (
        <ListItem
          icon={Mail}
          iconTone="n"
          title={t('accounts.fields.email')}
          subtitle={teacher.contactEmail}
          divider
        />
      ) : null}
    </Card>
  );

  return (
    <View className="gap-3 tablet:gap-4.5">
      <Button
        label={t('accounts.teachers.all')}
        icon={ChevronLeft}
        variant="ghost"
        size="sm"
        onPress={onBack}
      />
      {wide ? (
        <Card className="flex-row items-center gap-4.5">
          <PersonPhoto name={teacher.fullName} fileId={null} size="lg" soft={false} />
          {head}
          {call}
          {edit}
        </Card>
      ) : (
        <>
          <View className="flex-row items-center gap-3">
            <PersonPhoto name={teacher.fullName} fileId={null} size="lg" soft={false} />
            {head}
          </View>
          {call || edit ? (
            <View className="flex-row gap-3">
              {call}
              {edit}
            </View>
          ) : null}
        </>
      )}
      {wide ? (
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1 gap-3.5">
            <Text accessibilityRole="header" variant="heading">
              {t('accounts.teachers.details')}
            </Text>
            {details}
          </View>
          {account ? (
            <Card className="w-aside gap-3.5">
              <Text accessibilityRole="header" variant="heading">
                {t('accounts.teachers.account')}
              </Text>
              {account}
            </Card>
          ) : null}
        </View>
      ) : (
        <>
          {details}
          {account ? <Card>{account}</Card> : null}
        </>
      )}
    </View>
  );
}
