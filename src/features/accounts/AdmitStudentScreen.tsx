import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, GraduationCap } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { Button, EmptyState, Heading, RadioGroup, Text } from '@/components/ui';
import {
  useCanHandleEnquiries,
  useEnquiry,
  useLinkEnquiryStudent,
} from '@/features/enquiries/queries';
import { AdmissionFeeStep, hasFee } from '@/features/fees/AdmissionFeeStep';
import { useBatchFees, useCanHandleFees, useCreateFeePlan } from '@/features/fees/queries';
import { toPaise } from '@/features/fees/schema';
import { useWorkingBranch } from '@/features/setup/parts';
import { useBatches } from '@/features/setup/queries';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { OfficePage } from '@/features/office';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import type { CreatedAccount } from '@/services/accountsApi';
import type { Batch } from '@/services/setupApi';

import { useBatchHeadcounts, useCreateAccount } from './queries';
import { useAccountRights } from './rights';
import {
  ADMISSION_STEPS,
  admissionSchema,
  RELATIONS,
  type AdmissionForm,
  type StudentForm,
} from './schema';
import { ParentFields, StudentFields } from './StudentEditor';
import { AdmitProgress, RadioDot, StepBody } from './AdmitParts';
import { TemporaryPasswordCard } from './TemporaryPasswordCard';
import { FormUsernameField } from './UsernameField';

const STEP_KEYS = ['student', 'batch', 'consent', 'fee', 'review'] as const;

const EMPTY: AdmissionForm = {
  username: '',
  fullName: '',
  dateOfBirth: '',
  schoolName: '',
  studentPhone: '',
  address: '',
  parentName: '',
  relation: undefined as unknown as AdmissionForm['relation'],
  parentPhone: '',
  parentEmail: '',
  batchId: '',
  paperConsent: false,
  consentFormNo: '',
  consentGivenBy: '',
  feeDiscount: '',
  feeScholarship: '',
  feeNote: '',
};

/**
 * Admit student (ui-context.md "Admin: Admit student"): student and
 * parent, batch, consent, fee, review and create. The fee plan is made
 * right after the account (Fees switch and a batch fee needed; otherwise
 * later from the profile). Only into the current year's active batches.
 */
export function AdmitStudentScreen() {
  const { t } = useTranslation();
  const { branchId } = useWorkingBranch();
  const { year, isPastYear } = useActiveYear();
  const rights = useAccountRights();

  const back = (
    <Button
      label={t('accounts.profile.back')}
      icon={ArrowLeft}
      variant="ghost"
      align="start"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/staff/students'))}
    />
  );

  let blocked: string | null = null;
  if (!rights.manage) blocked = t('accounts.students.readOnly');
  else if (!branchId) blocked = t('accounts.students.pickBranch');
  else if (!year || isPastYear) blocked = t('accounts.admit.pastYear');

  return (
    <OfficePage>
      <View className="gap-4">
        {back}
        <Heading>{t('accounts.admit.title')}</Heading>
        {blocked || !branchId || !year ? (
          <EmptyState icon={GraduationCap} message={blocked ?? ''} />
        ) : (
          <Admission branchId={branchId} yearId={year.id} yearLabel={year.label} />
        )}
      </View>
    </OfficePage>
  );
}

function Admission({
  branchId,
  yearId,
  yearLabel,
}: {
  branchId: string;
  yearId: string;
  yearLabel: string;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const create = useCreateAccount();
  const error = useSaveError(create.error);
  const batches = useBatches(branchId, yearId);
  const [step, setStep] = useState(0);
  const [created, setCreated] = useState<{ name: string; account: CreatedAccount } | null>(null);
  const canFees = useCanHandleFees();
  const batchFees = useBatchFees(canFees ? branchId : null, yearId);
  const createPlan = useCreateFeePlan();
  const [feeResult, setFeeResult] = useState<{ ok: boolean; text: string } | null>(null);
  // The enquiry link after an admission from an enquiry (null: none).
  const [linked, setLinked] = useState<{
    enquiryId: string;
    studentId: string;
    ok: boolean | null;
    text: string;
  } | null>(null);
  const { control, trigger, handleSubmit, reset, getValues, setValue } = useForm<AdmissionForm>({
    resolver: zodResolver(admissionSchema),
    defaultValues: EMPTY,
  });
  // Admitting from an enquiry (Unit 34): its details fill the form, and
  // the enquiry is linked to the new student afterwards.
  const { enquiry: enquiryId } = useLocalSearchParams<{ enquiry?: string }>();
  const canEnquiries = useCanHandleEnquiries();
  const fromEnquiry = useEnquiry(canEnquiries && enquiryId ? enquiryId : null);
  const linkEnquiry = useLinkEnquiryStudent();
  const enquiry = fromEnquiry.data?.branchId === branchId ? fromEnquiry.data : null;
  useEffect(() => {
    if (!enquiry) return;
    reset({
      ...EMPTY,
      fullName: enquiry.studentName,
      parentName: enquiry.parentName ?? '',
      parentPhone: enquiry.phone,
      parentEmail: enquiry.email ?? '',
      schoolName: enquiry.schoolName ?? '',
    });
  }, [enquiry, reset]);
  const activeBatches = (batches.data ?? []).filter((b) => b.isActive);
  const steps = STEP_KEYS.map((key) => t(`accounts.admit.steps.${key}`));

  const next = async () => {
    if (!(await trigger([...ADMISSION_STEPS[step]]))) return;
    // Consent is usually signed by the parent named in step 1.
    if (step === 1 && getValues('consentGivenBy') === '') {
      setValue('consentGivenBy', getValues('parentName'));
    }
    setStep(step + 1);
  };

  const link = async (enquiryId: string, studentId: string) => {
    setLinked({ enquiryId, studentId, ok: null, text: t('accounts.admit.enquiryLinking') });
    try {
      await linkEnquiry.mutateAsync({ id: enquiryId, studentId });
      setLinked({ enquiryId, studentId, ok: true, text: t('accounts.admit.enquiryLinked') });
    } catch (linkError) {
      setLinked({
        enquiryId,
        studentId,
        ok: false,
        text: t('accounts.admit.enquiryLinkFailed', {
          error: t(toAppError(linkError).messageKey),
        }),
      });
    }
  };

  const onCreate = handleSubmit(async (values) => {
    let account: CreatedAccount;
    try {
      account = await create.mutateAsync({
        role: 'student',
        username: values.username.trim(),
        full_name: values.fullName.trim(),
        branch_id: branchId,
        batch_id: values.batchId,
        parent_name: values.parentName.trim(),
        parent_phone: values.parentPhone.trim(),
        parent_email: values.parentEmail.trim().toLowerCase(),
        student_phone: values.studentPhone.trim(),
        date_of_birth: values.dateOfBirth,
        address: values.address.trim(),
        school_name: values.schoolName.trim(),
        paper_consent: values.paperConsent
          ? {
              given_by_name: values.consentGivenBy.trim(),
              relation: values.relation,
              form_no: values.consentFormNo.trim(),
            }
          : undefined,
      });
    } catch {
      return;
    }
    setCreated({ name: values.fullName.trim(), account });
    if (enquiry) {
      void link(enquiry.id, account.user_id);
    }
    const fee = batchFees.data?.find((row) => row.batchId === values.batchId);
    if (!canFees || !hasFee(fee)) return;
    try {
      await createPlan.mutateAsync({
        studentId: account.user_id,
        discountPaise: toPaise(values.feeDiscount),
        scholarshipPaise: toPaise(values.feeScholarship),
        openingDuePaise: 0,
        note: values.feeNote || undefined,
      });
      setFeeResult({ ok: true, text: t('fees.admit.planDone') });
    } catch (planError) {
      setFeeResult({
        ok: false,
        text: t('fees.admit.planFailed', { error: t(toAppError(planError).messageKey) }),
      });
    }
  });

  if (created) {
    return (
      <View className="gap-3">
        {createPlan.isPending ? <Text tone="secondary">{t('fees.admit.planMaking')}</Text> : null}
        {linked ? (
          <View className="gap-2">
            <Text
              tone={linked.ok === false ? 'error' : linked.ok ? 'success' : 'secondary'}
              accessibilityLiveRegion="polite"
            >
              {linked.text}
            </Text>
            {linked.ok === false ? (
              <Button
                label={t('accounts.admit.enquiryRetry')}
                variant="secondary"
                align="start"
                onPress={() => void link(linked.enquiryId, linked.studentId)}
              />
            ) : null}
          </View>
        ) : null}
        {feeResult ? (
          <Text tone={feeResult.ok ? 'success' : 'error'} accessibilityLiveRegion="polite">
            {feeResult.text}
          </Text>
        ) : null}
        <TemporaryPasswordCard
          name={created.name}
          username={created.account.username}
          password={created.account.temporary_password}
          emailedTo={created.account.emailed_to}
          admissionNo={created.account.admission_no}
          onDone={() => router.replace('/staff/students')}
          actions={
            <>
              <Button
                label={t('accounts.admit.viewProfile')}
                onPress={() =>
                  router.replace({
                    pathname: '/staff/students/[id]',
                    params: { id: created.account.user_id },
                  })
                }
              />
              <Button
                label={t('accounts.admit.another')}
                variant="ghost"
                onPress={() => {
                  reset(EMPTY);
                  create.reset();
                  setCreated(null);
                  setFeeResult(null);
                  setLinked(null);
                  setStep(0);
                  // A fresh admission: not from the enquiry just used.
                  router.setParams({ enquiry: undefined });
                }}
              />
            </>
          }
        />
      </View>
    );
  }

  return (
    <View className="gap-4">
      {enquiry ? (
        <Text tone="secondary">{t('enquiries.admitFrom', { name: enquiry.studentName })}</Text>
      ) : null}
      <AdmitProgress steps={steps} current={step} />
      <StepBody title={steps[step] ?? ''}>
        {step === 0 ? <StudentStep control={control} /> : null}
        {step === 1 ? (
          <QueryView
            pending={batches.isPending}
            error={batches.isError}
            onRetry={() => void batches.refetch()}
          >
            {activeBatches.length ? (
              <BatchStep control={control} batches={activeBatches} branchId={branchId} />
            ) : (
              <Text tone="secondary">{t('accounts.admit.noBatches', { year: yearLabel })}</Text>
            )}
          </QueryView>
        ) : null}
        {step === 2 ? <ConsentStep control={control} /> : null}
        {step === 3 ? (
          <AdmissionFeeStep
            control={control}
            names={{ discount: 'feeDiscount', scholarship: 'feeScholarship', note: 'feeNote' }}
            branchId={branchId}
            yearId={yearId}
            batchId={getValues('batchId')}
          />
        ) : null}
        {step === 4 ? (
          <Review values={getValues()} batches={activeBatches} showFee={canFees} onEdit={setStep} />
        ) : null}
        {error ? (
          <Text tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </StepBody>
      <View className={wide ? 'flex-row justify-end gap-2.5' : 'flex-row gap-2.5'}>
        <Button
          label={t('accounts.admit.back')}
          variant="outline"
          disabled={step === 0 || create.isPending}
          onPress={() => setStep(step - 1)}
        />
        {step < steps.length - 1 ? (
          <Button
            label={
              wide
                ? t('accounts.admit.nextTo', { step: steps[step + 1] ?? '' })
                : t('accounts.admit.next')
            }
            size={wide ? 'lg' : 'md'}
            className={wide ? undefined : 'flex-1'}
            onPress={() => void next()}
          />
        ) : (
          <Button
            label={t('accounts.admit.create')}
            size={wide ? 'lg' : 'md'}
            className={wide ? undefined : 'flex-1'}
            loading={create.isPending}
            onPress={() => void onCreate()}
          />
        )}
      </View>
    </View>
  );
}

function StudentStep({ control }: { control: Control<AdmissionForm> }) {
  const { t } = useTranslation();
  const shared = control as unknown as Control<StudentForm>;
  return (
    <>
      <Text variant="bodyStrong">{t('accounts.admit.studentSection')}</Text>
      <FormUsernameField control={control} name="username" />
      <StudentFields control={shared} />
      <Text variant="bodyStrong">{t('accounts.admit.parentSection')}</Text>
      <Controller
        control={control}
        name="relation"
        render={({ field, fieldState }) => (
          <RadioGroup
            label={t('accounts.studentFields.relation')}
            options={RELATIONS.map((value) => ({
              value,
              label: t(`accounts.studentFields.relations.${value}`),
            }))}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error ? t('accounts.errors.choose') : undefined}
          />
        )}
      />
      <ParentFields control={shared} />
    </>
  );
}

/** "Any" plus each value, shown only when there is a choice to make. */
function FilterChips({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  if (values.length < 2) return null;
  return (
    <View className="gap-2">
      <Text variant="small" tone="secondary" className="font-semibold">
        {label}
      </Text>
      <ChoiceChips
        label={label}
        value={value}
        onChange={onChange}
        options={[
          { value: '', label: t('accounts.admit.any') },
          ...values.map((v) => ({ value: v, label: v })),
        ]}
      />
    </View>
  );
}

function batchLine(batch: Batch, t: (key: string) => string) {
  return [
    batch.className,
    batch.boardName,
    batch.mediumName,
    t(`setup.batches.${batch.shift}`),
  ].join(' · ');
}

function BatchStep({
  control,
  batches,
  branchId,
}: {
  control: Control<AdmissionForm>;
  batches: readonly Batch[];
  branchId: string;
}) {
  const { t } = useTranslation();
  const headcounts = useBatchHeadcounts(branchId);
  const [klass, setKlass] = useState('');
  const [board, setBoard] = useState('');
  const [medium, setMedium] = useState('');
  const distinct = (pick: (b: Batch) => string) => [...new Set(batches.map(pick))].sort();
  const shown = batches
    .filter(
      (b) =>
        (!klass || b.className === klass) &&
        (!board || b.boardName === board) &&
        (!medium || b.mediumName === medium),
    )
    .sort((a, b) => a.classSortOrder - b.classSortOrder || a.name.localeCompare(b.name));

  return (
    <>
      <FilterChips
        label={t('accounts.admit.class')}
        values={distinct((b) => b.className)}
        value={klass}
        onChange={setKlass}
      />
      <FilterChips
        label={t('accounts.admit.board')}
        values={distinct((b) => b.boardName)}
        value={board}
        onChange={setBoard}
      />
      <FilterChips
        label={t('accounts.admit.medium')}
        values={distinct((b) => b.mediumName)}
        value={medium}
        onChange={setMedium}
      />
      <Controller
        control={control}
        name="batchId"
        render={({ field, fieldState }) => (
          <View
            className="gap-2"
            accessibilityRole="radiogroup"
            accessibilityLabel={t('accounts.studentFields.batch')}
          >
            <Text variant="small" tone="secondary" className="font-semibold">
              {t('accounts.studentFields.batch')}
            </Text>
            {shown.map((batch) => {
              const selected = field.value === batch.id;
              return (
                <Pressable
                  key={batch.id}
                  accessibilityRole="radio"
                  accessibilityLabel={batch.name}
                  aria-checked={selected}
                  onPress={() => field.onChange(batch.id)}
                  // Canvas A-Admit batch card: radius 18, a 2 px edge (ink when
                  // picked, on the yellow tint), a radio dot, name and line.
                  className={cn(
                    'min-h-14 flex-row items-center gap-3 rounded-card border-2 p-4',
                    selected ? 'border-ink bg-accent-soft' : 'border-default bg-surface',
                  )}
                >
                  <RadioDot selected={selected} />
                  <View className="min-w-0 flex-1">
                    <Text className="font-bold">{batch.name}</Text>
                    <Text variant="small" tone="muted">
                      {batchLine(batch, t as (key: string) => string)}
                    </Text>
                  </View>
                  <Text variant="caption" tone="muted" numeric>
                    {t('accounts.admit.headcount', { count: headcounts.data?.[batch.id] ?? 0 })}
                  </Text>
                </Pressable>
              );
            })}
            {fieldState.error ? (
              <Text variant="caption" tone="error" accessibilityRole="alert">
                {t('accounts.errors.chooseBatch')}
              </Text>
            ) : null}
          </View>
        )}
      />
    </>
  );
}

function ConsentStep({ control }: { control: Control<AdmissionForm> }) {
  const { t } = useTranslation();
  const paper = useWatch({ control, name: 'paperConsent' });
  return (
    <>
      <FormCheckbox
        control={control}
        name="paperConsent"
        label={t('accounts.admit.consentPaper')}
      />
      {paper ? (
        <>
          <Text variant="small" tone="secondary">
            {t('accounts.admit.consentPaperHint')}
          </Text>
          <FormTextField
            control={control}
            name="consentFormNo"
            label={t('accounts.admit.formNo')}
            autoCapitalize="characters"
          />
          <FormTextField
            control={control}
            name="consentGivenBy"
            label={t('accounts.admit.givenBy')}
          />
        </>
      ) : (
        <Text tone="secondary">{t('accounts.admit.consentLater')}</Text>
      )}
    </>
  );
}

function Review({
  values,
  batches,
  showFee,
  onEdit,
}: {
  values: AdmissionForm;
  batches: readonly Batch[];
  showFee: boolean;
  onEdit: (step: number) => void;
}) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  const batch = batches.find((b) => b.id === values.batchId);
  const relation = values.relation ? t(`accounts.studentFields.relations.${values.relation}`) : '';
  const sections: { step: number; title: string; rows: [string, string][] }[] = [
    {
      step: 0,
      title: t('accounts.admit.steps.student'),
      rows: [
        [t('accounts.username.label'), values.username],
        [t('accounts.fields.fullName'), values.fullName],
        [f('dateOfBirth'), values.dateOfBirth ? formatDate(values.dateOfBirth) : ''],
        [f('school'), values.schoolName],
        [f('studentPhone'), values.studentPhone],
        [f('address'), values.address],
        [f('parentName'), [values.parentName, relation].filter(Boolean).join(', ')],
        [f('parentPhone'), values.parentPhone],
        [f('parentEmail'), values.parentEmail],
      ],
    },
    {
      step: 1,
      title: t('accounts.admit.steps.batch'),
      rows: [
        [
          f('batch'),
          batch ? `${batch.name} (${batchLine(batch, t as (key: string) => string)})` : '',
        ],
      ],
    },
    {
      step: 2,
      title: t('accounts.admit.steps.consent'),
      rows: [
        [
          t('accounts.admit.steps.consent'),
          values.paperConsent
            ? t('accounts.admit.consentYes', {
                formNo: values.consentFormNo,
                name: values.consentGivenBy,
                relation,
              })
            : t('accounts.admit.consentNo'),
        ],
      ],
    },
    ...(showFee
      ? [
          {
            step: 3,
            title: t('accounts.admit.steps.fee'),
            rows: [
              [
                t('fees.card.discount'),
                values.feeDiscount ? formatRupees(toPaise(values.feeDiscount)) : '',
              ],
              [
                t('fees.card.scholarship'),
                values.feeScholarship ? formatRupees(toPaise(values.feeScholarship)) : '',
              ],
              [t('fees.card.note'), values.feeNote],
            ] as [string, string][],
          },
        ]
      : []),
  ];

  return (
    <View className="gap-4">
      {sections.map((section) => (
        <View key={section.step} className="gap-2 border-b border-default pb-4">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text variant="bodyStrong">{section.title}</Text>
            <Button
              label={t('accounts.admit.edit')}
              accessibilityLabel={`${t('accounts.admit.edit')}: ${section.title}`}
              variant="ghost"
              onPress={() => onEdit(section.step)}
            />
          </View>
          {section.rows.map(([label, value]) => (
            <View key={label} className="gap-1">
              <Text variant="small" tone="secondary">
                {label}
              </Text>
              <Text tone={value ? 'primary' : 'muted'}>
                {value || t('accounts.studentFields.notGiven')}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
