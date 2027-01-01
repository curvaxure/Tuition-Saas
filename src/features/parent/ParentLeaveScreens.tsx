import { router } from 'expo-router';
import { Check, CalendarDays, CalendarOff, Plus, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QueryView } from '@/components/editor';
import {
  Button,
  DateField,
  EmptyState,
  Icon,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import type { Status } from '@/components/ui/statusStyles';
import { useSaveError } from '@/components/formFields';
import { isRequestableRange } from '@/features/leave/schema';
import { cn } from '@/lib/cn';
import {
  addDays,
  daysInRange,
  formatDayShort,
  formatDayShortYear,
  formatIstTime,
  istDate,
  todayIst,
} from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { LeaveStatus } from '@/services/leaveApi';
import type { Child, ChildLeave } from '@/services/parentApi';

import { ParentFrame } from './ParentFrame';
import { Body, Eyebrow, FilterChip, Panel } from './parts';
import {
  useChildLeave,
  useChildLeavePreview,
  useRequestChildLeave,
  useWithdrawChildLeave,
} from './queries';

const STATUS: Record<LeaveStatus, Status> = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  withdrawn: 'cancelled',
};

export function leaveDays(
  t: (key: never, options?: object) => string,
  from: string,
  to: string,
): string {
  return from === to
    ? formatDayShortYear(from)
    : (t('parent.leave.range' as never, {
        from: formatDayShortYear(from),
        to: formatDayShortYear(to),
      }) as string);
}

/** A child's leave requests (canvas P-Leave): waiting ones can be withdrawn. */
export function ParentLeaveScreen() {
  const { t } = useTranslation();
  return (
    <ParentFrame title={t('parent.leave.title')} back="/parent/me" bell={false}>
      {(child) => <LeaveList child={child} />}
    </ParentFrame>
  );
}

export function LeaveList({ child }: { child: Child }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const wide = useBreakpoint() !== 'phone';
  const leave = useChildLeave(child.studentId);
  const name = firstName(child.fullName);
  return (
    <View className="flex-1">
      <Body>
        <View className="flex-row items-center gap-3">
          <Text tone="muted" className="flex-1">
            {t('parent.leave.intro', { name })}
          </Text>
          {wide ? (
            <Button
              label={t('parent.leave.apply')}
              icon={CalendarDays}
              onPress={() => router.push('/parent/me/leave-new')}
            />
          ) : null}
        </View>
        <QueryView
          pending={leave.isPending}
          error={leave.isError}
          onRetry={() => void leave.refetch()}
        >
          {(leave.data ?? []).length === 0 ? (
            <EmptyState icon={CalendarOff} message={t('parent.leave.none')} />
          ) : (
            <View className="gap-3">
              {(leave.data ?? []).map((item) => (
                <LeaveCard key={item.id} item={item} studentId={child.studentId} />
              ))}
            </View>
          )}
        </QueryView>
      </Body>
      {wide ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/parent/me/leave-new')}
          className="absolute right-4 h-14 flex-row items-center gap-2 rounded-card bg-accent px-5 shadow-lg active:bg-accent-strong"
          style={{ bottom: insets.bottom + 24 }}
        >
          <Icon icon={Plus} size={20} tone="onAccent" />
          <Text className="font-bold text-on-accent">{t('parent.leave.apply')}</Text>
        </Pressable>
      )}
    </View>
  );
}

function LeaveCard({ item, studentId }: { item: ChildLeave; studentId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const withdraw = useWithdrawChildLeave(studentId);
  const days = daysInRange(item.fromDate, item.toDate);
  return (
    <Panel>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 font-bold">
          {leaveDays(t as never, item.fromDate, item.toDate)}
        </Text>
        <StatusLabel
          status={STATUS[item.status]}
          label={item.status === 'pending' ? t('parent.leave.waiting') : undefined}
        />
      </View>
      <Text variant="small" tone="muted">
        {t('parent.leave.line', { count: days, reason: item.reason })}
      </Text>
      {item.status === 'pending' ? (
        <>
          <Text variant="small" tone="secondary">
            {t('parent.leave.willCall')}
          </Text>
          <View className="flex-row">
            <Button
              label={t('parent.leave.withdraw')}
              variant="ghost"
              loading={withdraw.isPending}
              onPress={() =>
                withdraw.mutate(item.id, {
                  onSuccess: () => toast.show(t('parent.leave.withdrawn'), 'success'),
                  onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                })
              }
            />
          </View>
        </>
      ) : null}
      {item.status === 'rejected' ? (
        <Text variant="small" tone="secondary">
          {t('parent.leave.comeAsUsual')}
        </Text>
      ) : null}
    </Panel>
  );
}

type Reason = 'unwell' | 'family' | 'exam' | 'other';
const REASONS: readonly Reason[] = ['unwell', 'family', 'exam', 'other'];

/** Apply for a child's leave (canvas P-LeaveNew): the day, the lectures missed, a reason. */
export function ParentLeaveNewScreen() {
  const { t } = useTranslation();
  return (
    <ParentFrame title={t('parent.leave.apply')} back="/parent/leave" bell={false}>
      {(child) => <LeaveForm child={child} />}
    </ParentFrame>
  );
}

function LeaveForm({ child }: { child: Child }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const wide = useBreakpoint() !== 'phone';
  const today = todayIst();
  const quick = [today, addDays(today, 1), addDays(today, 2)];
  const [fromDate, setFrom] = useState(addDays(today, 1));
  const [toDate, setTo] = useState(addDays(today, 1));
  const [more, setMore] = useState(false);
  const [reason, setReason] = useState<Reason>('unwell');
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const request = useRequestChildLeave();
  const saveError = useSaveError(request.error);
  const valid = isRequestableRange(fromDate, toDate);
  const preview = useChildLeavePreview(child.studentId, fromDate, toDate, valid);
  const name = firstName(child.fullName);

  if (sent) {
    return (
      <Body>
        <View className="pt-20 items-center gap-4">
          <View
            aria-hidden
            className="h-24 w-24 items-center justify-center rounded-full bg-accent"
          >
            <Icon icon={Check} size={24} tone="onAccent" />
          </View>
          <Text accessibilityRole="header" variant="display">
            {t('parent.leave.sentTitle')}
          </Text>
          <Text tone="muted" className="text-center">
            {t('parent.leave.sentBody')}
          </Text>
          <Button
            label={t('parent.leave.seeRequests')}
            variant="outline"
            fullWidth
            onPress={() => router.replace('/parent/me/leave')}
          />
        </View>
      </Body>
    );
  }

  const send = () => {
    const words = t(`parent.leave.reasons.${reason}`);
    const full = note.trim() ? `${words}. ${note.trim()}` : words;
    request.mutate(
      { studentId: child.studentId, fromDate, toDate, reason: full },
      { onSuccess: () => setSent(true) },
    );
  };
  const lectures = preview.data ?? [];

  const button = (
    <Button
      label={t('parent.leave.send')}
      icon={Send}
      size="lg"
      fullWidth
      disabled={!valid}
      loading={request.isPending}
      onPress={send}
    />
  );

  return (
    <View className="flex-1">
      <Body>
        <Eyebrow>{t('parent.leave.whichDay')}</Eyebrow>
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {quick.map((day) => (
            <FilterChip
              key={day}
              label={day === today ? t('parent.today') : formatDayShort(day)}
              on={!more && fromDate === day && toDate === day}
              onPress={() => {
                setMore(false);
                setFrom(day);
                setTo(day);
              }}
            />
          ))}
          <FilterChip label={t('parent.leave.moreDays')} on={more} onPress={() => setMore(true)} />
        </View>
        {more ? (
          <View className="flex-row flex-wrap gap-3">
            <View className="min-w-36 flex-1">
              <DateField
                label={t('parent.leave.from')}
                min={today}
                value={fromDate}
                onChange={(v) => {
                  setFrom(v);
                  if (v > toDate) setTo(v);
                }}
              />
            </View>
            <View className="min-w-36 flex-1">
              <DateField
                label={t('parent.leave.to')}
                min={fromDate}
                value={toDate}
                onChange={setTo}
              />
            </View>
          </View>
        ) : null}
        {!valid ? (
          <Text variant="small" tone="error">
            {t('errors.leaveTooLong')}
          </Text>
        ) : null}
        <Eyebrow>{t('parent.leave.missing', { name })}</Eyebrow>
        <Panel flat>
          {preview.isPending && valid ? (
            <View className="min-h-14 justify-center px-4">
              <Text tone="muted">{t('common.loading')}</Text>
            </View>
          ) : lectures.length === 0 ? (
            <View className="min-h-14 justify-center px-4">
              <Text tone="muted">{t('parent.leave.noLectures')}</Text>
            </View>
          ) : (
            lectures.map((lecture, index) => (
              <View
                key={lecture.lectureId}
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-3',
                  index > 0 && 'border-t border-default',
                )}
              >
                <View
                  aria-hidden
                  className="h-6 w-6 items-center justify-center rounded-md border-2 border-ink bg-accent"
                >
                  <Icon icon={Check} size={16} tone="onAccent" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {lecture.subjectName}
                  </Text>
                  <Text variant="small" tone="muted">
                    {`${formatDayShort(istDate(lecture.startsAt))} · ${formatIstTime(lecture.startsAt)}`}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Panel>
        <Eyebrow>{t('parent.leave.reason')}</Eyebrow>
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {REASONS.map((r) => (
            <FilterChip
              key={r}
              label={t(`parent.leave.reasons.${r}`)}
              on={reason === r}
              onPress={() => setReason(r)}
            />
          ))}
        </View>
        <TextField
          label={t('parent.leave.noteLabel')}
          placeholder={t('parent.leave.notePlaceholder')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={250}
        />
        {saveError ? (
          <Text variant="small" tone="error">
            {saveError}
          </Text>
        ) : null}
        {wide ? button : null}
      </Body>
      {wide ? null : (
        <View
          className="flex-row gap-2 border-t border-default bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 18 }}
        >
          {button}
        </View>
      )}
    </View>
  );
}
