import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { ArrowLeft, Pencil, Phone, UserX } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { EditorCard, PageBody, QueryView } from '@/components/editor';
import { StudentFeesCard } from '@/features/fees/StudentFeesCard';
import { ParentLoginsCard } from '@/features/parent/ParentLoginsCard';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { PersonAvatar } from '@/components/files/PersonAvatar';
import { Button, Card, EmptyState, Heading, Text, useToast } from '@/components/ui';
import { formatDate, toIsoDate } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { StudentAccount } from '@/services/accountsApi';

import { PersonStatusLabel } from './AdminsScreen';
import { PersonActions } from './PersonActions';
import { useCanManage, useStudent, useUpdateStudent } from './queries';
import { useAccountRights } from './rights';
import { studentSchema, type StudentForm } from './schema';

/**
 * Student profile (ui-context.md "Student profile"): PersonHeader, the
 * student and parent details with Edit, the fee card (Fees switch) and
 * the account actions.
 */
export function StudentProfileScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const student = useStudent(id);
  const rights = useAccountRights();
  const [editing, setEditing] = useState(false);

  return (
    <PageBody>
      <View className="gap-3">
        <Button
          label={t('accounts.profile.back')}
          icon={ArrowLeft}
          variant="ghost"
          align="start"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/staff/students'))}
        />
        <QueryView
          pending={student.isPending}
          error={student.isError}
          onRetry={() => void student.refetch()}
        >
          {student.data ? (
            <View className="gap-3">
              <PersonHeader
                student={student.data}
                onEdit={rights.manage && !editing ? () => setEditing(true) : undefined}
              />
              {editing ? (
                <StudentEditor student={student.data} onDone={() => setEditing(false)} />
              ) : (
                <Details student={student.data} />
              )}
              <ParentLoginsCard
                studentId={student.data.id}
                parentName={student.data.parentName}
                parentPhone={student.data.parentPhone}
                parentEmail={student.data.parentEmail}
                canManage={rights.manage}
              />
              <StudentFeesCard studentId={student.data.id} fullName={student.data.fullName} />
              {rights.manage ? <Actions student={student.data} /> : null}
            </View>
          ) : (
            <EmptyState icon={UserX} message={t('accounts.profile.notFound')} />
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

function PersonHeader({ student, onEdit }: { student: StudentAccount; onEdit?: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <PersonAvatar name={student.fullName} fileId={student.avatarFileId} className="h-12 w-12" />
        <View className="flex-1 gap-1">
          <Heading>{student.fullName}</Heading>
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-mono" tone="secondary">
              {student.admissionNo}
            </Text>
            <Text tone="secondary">{student.batch?.name ?? t('accounts.students.noBatch')}</Text>
            <PersonStatusLabel status={student.status} />
          </View>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {student.parentPhone ? (
          <Button
            label={t('accounts.profile.callParent')}
            accessibilityLabel={t('accounts.profile.callParentA11y', {
              name: student.parentName,
              phone: student.parentPhone,
            })}
            icon={Phone}
            variant="secondary"
            onPress={() => void Linking.openURL(`tel:${student.parentPhone.replace(/\s/g, '')}`)}
          />
        ) : null}
        {onEdit ? (
          <Button
            label={t('accounts.profile.edit')}
            icon={Pencil}
            variant="secondary"
            onPress={onEdit}
          />
        ) : null}
      </View>
    </Card>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const { t } = useTranslation();
  return (
    <View className="gap-1">
      <Text variant="small" tone="secondary">
        {label}
      </Text>
      <Text tone={value ? 'primary' : 'muted'} className={mono ? 'font-mono' : undefined}>
        {value || t('accounts.studentFields.notGiven')}
      </Text>
    </View>
  );
}

function Details({ student }: { student: StudentAccount }) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  const wide = useBreakpoint() !== 'phone';
  // flex-1 only side by side: stacked, a zero flex-basis lets the columns
  // shrink and overlap on web.
  return (
    <Card>
      <View className={wide ? 'flex-row gap-6' : 'gap-4'}>
        <View className={wide ? 'flex-1 gap-3' : 'gap-3'}>
          <Text variant="bodyStrong">{t('accounts.profile.details')}</Text>
          <Row label={t('accounts.username.label')} value={student.username} mono />
          <Row label={f('admittedOn')} value={formatDate(student.admittedOn)} />
          <Row
            label={f('dateOfBirth')}
            value={student.dateOfBirth ? formatDate(student.dateOfBirth) : ''}
          />
          <Row label={f('school')} value={student.schoolName} />
          <Row label={f('studentPhone')} value={student.studentPhone} />
          <Row label={f('address')} value={student.address} />
        </View>
        <View className={wide ? 'flex-1 gap-3' : 'gap-3'}>
          <Text variant="bodyStrong">{t('accounts.profile.parent')}</Text>
          <Row label={f('parentName')} value={student.parentName} />
          <Row label={f('parentPhone')} value={student.parentPhone} />
          <Row label={f('parentEmail')} value={student.parentEmail} />
        </View>
      </View>
    </Card>
  );
}

/** Name and details fields, shared with admission step 1. */
export function StudentFields({
  control,
}: {
  control: Parameters<typeof FormTextField<StudentForm>>[0]['control'];
}) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  return (
    <>
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <FormDateField
        control={control}
        name="dateOfBirth"
        label={f('dateOfBirth')}
        max={toIsoDate(new Date())}
      />
      <FormTextField control={control} name="schoolName" label={f('school')} />
      <FormTextField
        control={control}
        name="studentPhone"
        label={f('studentPhone')}
        keyboardType="phone-pad"
      />
      <FormTextField control={control} name="address" label={f('address')} multiline />
    </>
  );
}

export function ParentFields({
  control,
}: {
  control: Parameters<typeof FormTextField<StudentForm>>[0]['control'];
}) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  return (
    <>
      <FormTextField control={control} name="parentName" label={f('parentName')} />
      <FormTextField
        control={control}
        name="parentPhone"
        label={f('parentPhone')}
        keyboardType="phone-pad"
      />
      <FormTextField
        control={control}
        name="parentEmail"
        label={f('parentEmail')}
        hint={f('parentEmailHint')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
    </>
  );
}

function StudentEditor({ student, onDone }: { student: StudentAccount; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useUpdateStudent();
  const error = useSaveError(save.error);
  const { control, handleSubmit } = useForm<StudentForm>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      fullName: student.fullName,
      dateOfBirth: student.dateOfBirth,
      schoolName: student.schoolName,
      studentPhone: student.studentPhone,
      address: student.address,
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      parentEmail: student.parentEmail,
    },
  });

  const onSave = handleSubmit(async ({ fullName, ...details }) => {
    try {
      await save.mutateAsync({ id: student.id, fullName, details });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t('accounts.profile.editTitle', { name: student.fullName })}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={error}
    >
      <StudentFields control={control} />
      <Text variant="bodyStrong">{t('accounts.profile.parent')}</Text>
      <ParentFields control={control} />
    </EditorCard>
  );
}

function Actions({ student }: { student: StudentAccount }) {
  const canDelete = useCanManage(student.id, 'delete');
  return (
    <Card>
      <PersonActions person={student} canDelete={canDelete === true} />
    </Card>
  );
}
