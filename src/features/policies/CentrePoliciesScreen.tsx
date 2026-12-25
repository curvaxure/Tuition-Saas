import { Lock } from 'lucide-react-native';
import { Children, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Card, Icon, Select, Switch, Text, useToast } from '@/components/ui';
import { usePlanFeature } from '@/features/billing/queries';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Answer3, CentrePolicies } from '@/services/policiesApi';

import { useCentrePolicies, useSetCentrePolicies } from './queries';
import { SegmentedChoice } from './SegmentedChoice';

const WINDOW_HOURS = ['2', '6', '12', '24', '48', '72'] as const;

/**
 * The Centre head's 12 policies (roles doc "Centre policies"), in the
 * canvas Features and settings style: an eyebrow per group, a flat card of
 * rows. Each change saves at once; the server applies it everywhere.
 */
export function CentrePoliciesScreen() {
  const { t } = useTranslation();
  const policies = useCentrePolicies();
  const save = useSetCentrePolicies();
  const toast = useToast();
  const error = useSaveError(save.error);

  const change = (next: Partial<CentrePolicies>) => {
    save.mutate(next, { onSuccess: () => toast.show(t('policies.centre.saved')) });
  };
  const answer3 = (
    key: 'teacher_lecture_changes' | 'teacher_announcements' | 'teacher_chat_groups',
  ) =>
    (['off', 'approval', 'allowed'] as const).map((value) => ({
      value,
      label: t(`policies.centre.answers.${value}`),
    }));

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-3">
        <SectionHeader title={t('policies.centre.title')} pageTitle />
        <Text tone="secondary">{t('policies.centre.intro')}</Text>
        {error ? (
          <Text tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        <QueryView
          pending={policies.isPending}
          error={policies.isError}
          onRetry={() => void policies.refetch()}
        >
          {policies.data ? (
            <PolicyGroups
              value={policies.data}
              onChange={change}
              answer3={answer3}
              busy={save.isPending}
            />
          ) : null}
        </QueryView>
      </View>
    </PageBody>
  );
}

function PolicyGroups({
  value,
  onChange,
  answer3,
  busy,
}: {
  value: CentrePolicies;
  onChange: (next: Partial<CentrePolicies>) => void;
  answer3: (
    key: 'teacher_lecture_changes' | 'teacher_announcements' | 'teacher_chat_groups',
  ) => { value: Answer3; label: string }[];
  busy: boolean;
}) {
  const { t } = useTranslation();
  const item = (key: keyof CentrePolicies) => t(`policies.centre.items.${key}.title`);
  // Chat rules only matter when the plan has chat (SaaS M2 plan features).
  const chat = usePlanFeature('chat').enabled;
  const onOff = (key: keyof CentrePolicies, locked = false) => (
    <SwitchRow
      key={key}
      label={item(key)}
      value={value[key] === 'on'}
      disabled={busy || locked}
      onValueChange={(on) => onChange({ [key]: on ? 'on' : 'off' })}
    />
  );

  return (
    <View className="gap-3">
      <Group title={t('policies.centre.groups.attendance')}>
        <PolicyRow label={item('attendance_marking')}>
          <Select
            variant="field"
            label={item('attendance_marking')}
            value={value.attendance_marking}
            disabled={busy}
            onChange={(next) => onChange({ attendance_marking: next })}
            options={(['office', 'teacher_window', 'teacher_any'] as const).map((v) => ({
              value: v,
              label: t(`policies.centre.items.attendance_marking.${v}`),
            }))}
          />
        </PolicyRow>
        {value.attendance_marking === 'teacher_window' ? (
          <PolicyRow label={item('attendance_window_hours')}>
            <Select
              variant="field"
              label={item('attendance_window_hours')}
              value={String(value.attendance_window_hours)}
              disabled={busy}
              onChange={(next) => onChange({ attendance_window_hours: Number(next) })}
              options={WINDOW_HOURS.map((h) => ({
                value: h,
                label: t('policies.centre.items.attendance_window_hours.value', {
                  count: Number(h),
                }),
              }))}
            />
          </PolicyRow>
        ) : null}
        <SwitchRow
          label={item('student_self_absence')}
          description={t('policies.centre.items.student_self_absence.approval')}
          value={value.student_self_absence === 'approval'}
          disabled={busy}
          onValueChange={(on) => onChange({ student_self_absence: on ? 'approval' : 'off' })}
        />
      </Group>

      <Group title={t('policies.centre.groups.lessons')}>
        {(['teacher_lecture_changes', 'teacher_announcements'] as const).map((key) => (
          <PolicyRow key={key} label={item(key)}>
            <SegmentedChoice<Answer3>
              label={item(key)}
              value={value[key]}
              disabled={busy}
              onChange={(next) => onChange({ [key]: next })}
              options={answer3(key)}
            />
          </PolicyRow>
        ))}
      </Group>

      <Group title={t('policies.centre.groups.messages')}>
        {chat ? null : (
          <View className="px-4 py-3">
            <Text variant="small" tone="muted">
              {t('policies.centre.chatNotInPlan')}
            </Text>
          </View>
        )}
        <PolicyRow label={item('teacher_chat_groups')}>
          <SegmentedChoice<Answer3>
            label={item('teacher_chat_groups')}
            value={value.teacher_chat_groups}
            disabled={busy || !chat}
            onChange={(next) => onChange({ teacher_chat_groups: next })}
            options={answer3('teacher_chat_groups')}
          />
        </PolicyRow>
        <FixedRow
          label={item('student_chat_groups')}
          note={t('policies.centre.items.student_chat_groups.fixed')}
        />
        {onOff('students_message_students', !chat)}
        {onOff('parents_message_parents', !chat)}
        {onOff('parents_message_teachers', !chat)}
      </Group>

      <Group title={t('policies.centre.groups.learning')}>
        {onOff('doubts_without_names')}
        <PolicyRow label={item('teacher_content_library')}>
          <SegmentedChoice<'own_subjects' | 'all'>
            label={item('teacher_content_library')}
            value={value.teacher_content_library}
            disabled={busy}
            onChange={(next) => onChange({ teacher_content_library: next })}
            options={(['own_subjects', 'all'] as const).map((v) => ({
              value: v,
              label: t(`policies.centre.items.teacher_content_library.${v}`),
            }))}
          />
        </PolicyRow>
        {onOff('student_fee_alerts')}
      </Group>

      <Card className="gap-2">
        <Text variant="bodyStrong">{t('policies.centre.fixedTitle')}</Text>
        <Text variant="small" tone="secondary">
          {t('policies.centre.fixed')}
        </Text>
      </Card>
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text variant="caption" tone="muted" className="mt-2 uppercase">
        {title}
      </Text>
      <Card padded={false}>
        {Children.toArray(children).map((child, index) => (
          <View key={index} className={index > 0 ? 'border-t border-default' : undefined}>
            {child}
          </View>
        ))}
      </Card>
    </View>
  );
}

/** A policy with its control beside the label on wide screens, below it on phones. */
function PolicyRow({ label, children }: { label: string; children: ReactNode }) {
  const isPhone = useBreakpoint() === 'phone';
  return (
    <View className={`gap-2 px-4 py-3 ${isPhone ? '' : 'flex-row items-center gap-4'}`}>
      <Text variant="bodyStrong" className={isPhone ? undefined : 'flex-1'}>
        {label}
      </Text>
      <View className={isPhone ? undefined : 'w-64'}>{children}</View>
    </View>
  );
}

function SwitchRow(props: {
  label: string;
  description?: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View className="px-4 py-1">
      <Switch {...props} />
    </View>
  );
}

function FixedRow({ label, note }: { label: string; note: string }) {
  return (
    <View className="min-h-14 flex-row items-center gap-3 px-4 py-3">
      <View className="flex-1 gap-1">
        <Text>{label}</Text>
        <Text variant="small" tone="muted">
          {note}
        </Text>
      </View>
      <Icon icon={Lock} size={20} tone="muted" />
    </View>
  );
}
