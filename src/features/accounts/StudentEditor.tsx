import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react-native';
import { Children, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Text, TextField, useToast } from '@/components/ui';
import { Eyebrow } from '@/features/office';
import { toIsoDate } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { StudentAccount } from '@/services/accountsApi';

import { useUpdateStudent } from './queries';
import { studentSchema, type StudentForm } from './schema';

type StudentControl = Parameters<typeof FormTextField<StudentForm>>[0]['control'];

/** Two fields side by side on wide screens (canvas .g2 / .grid2), stacked on phones. */
export function Pair({ children }: { children: ReactNode }) {
  const wide = useBreakpoint() !== 'phone';
  if (!wide) return <View className="gap-3">{children}</View>;
  return (
    <View className="flex-row gap-3">
      {Children.map(children, (child) => (
        <View className="min-w-0 flex-1">{child}</View>
      ))}
    </View>
  );
}

/** Name and details fields, shared with admission step 1. */
export function StudentFields({ control }: { control: StudentControl }) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  return (
    <>
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <Pair>
        <FormDateField
          control={control}
          name="dateOfBirth"
          label={f('dateOfBirth')}
          max={toIsoDate(new Date())}
        />
        <FormTextField control={control} name="schoolName" label={f('school')} />
      </Pair>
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

export function ParentFields({ control }: { control: StudentControl }) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  return (
    <>
      <FormTextField control={control} name="parentName" label={f('parentName')} />
      <Pair>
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
      </Pair>
    </>
  );
}

/**
 * Edit a student in place on the profile (canvas A-EditStudent,
 * W-A-EditStudent): Student and Parent or guardian, as eyebrow sections on
 * phones and titled cards on wide screens, then Cancel and Save changes.
 */
export function StudentEditor({
  student,
  onDone,
}: {
  student: StudentAccount;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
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

  const section = (title: string, body: ReactNode) =>
    wide ? (
      <Card className="gap-3.5">
        <Text accessibilityRole="header" variant="heading">
          {title}
        </Text>
        {body}
      </Card>
    ) : (
      <View className="gap-3">
        <Eyebrow>{title}</Eyebrow>
        {body}
      </View>
    );

  return (
    <View
      className="gap-4"
      accessibilityLabel={t('accounts.profile.editTitle', { name: student.fullName })}
    >
      {section(
        t('accounts.profile.details'),
        <>
          <StudentFields control={control} />
          <TextField
            label={t('accounts.studentFields.admissionNo')}
            value={student.admissionNo}
            editable={false}
          />
        </>,
      )}
      {section(t('accounts.profile.parentTitle'), <ParentFields control={control} />)}
      {error ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-2.5">
        <Button
          label={t('setup.cancel')}
          variant="outline"
          disabled={save.isPending}
          onPress={onDone}
        />
        <Button
          label={t('accounts.profile.saveChanges')}
          icon={Check}
          loading={save.isPending}
          className={wide ? undefined : 'flex-1'}
          onPress={() => void onSave()}
        />
      </View>
    </View>
  );
}
