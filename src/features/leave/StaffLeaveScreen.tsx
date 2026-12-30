import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  CalendarOff,
  Check,
  ChevronRight,
  Phone,
  UserRoundX,
} from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';

import { levelRights } from '@/lib/staffLevels';
import { QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  ListItem,
  Segmented,
  Text,
  useToast,
} from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { OfficePage } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { StaffTeacherLeave } from '@/features/teacherLeave/StaffTeacherLeave';
import { useTeacherLeaves } from '@/features/teacherLeave/queries';
import { formatDateRange, formatMoment } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { LeaveRequest } from '@/services/leaveApi';

import { useDecideLeave, useLeaveRealtime, useLeaveRequests } from './queries';
import { decisionSchema, type DecisionForm } from './schema';
import { LeaveStatusLabel } from './status';

type Tab = 'open' | 'decided';
type Who = 'students' | 'teachers';

/**
 * Whether the signed-in person may approve or reject: the Centre head, or
 * office staff with Leave at Edit (M5 levels; decide_leave checks the same).
 */
export function useCanDecideLeave(): boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return false;
  const { role, levels } = state.user.profile;
  return levelRights(role, levels, 'leave').edit;
}

/**
 * Office leave requests (canvas A-LeaveRequests, W-A-LeaveRequests,
 * A-TeacherLeave, W-A-TeacherLeave). Students' requests: waiting (oldest
 * first) or decided; phones show each request as a card with its call
 * and decision, and a yellow card leads to teacher leave; wide screens
 * show the list (340) beside the open request. New requests arrive live.
 */
export function StaffLeaveScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; who?: string }>();
  const { branchId, loading } = useWorkingBranch();
  const canDecide = useCanDecideLeave();
  const wide = useBreakpoint() !== 'phone';
  const [who, setWho] = useState<Who>(params.who === 'teachers' ? 'teachers' : 'students');
  const [tab, setTab] = useState<Tab>('open');
  const students = useLeaveRequests(branchId, true, !loading);
  const teachers = useTeacherLeaves(branchId, true, !loading);
  const studentCount = students.data?.length ?? 0;
  const teacherCount = teachers.data?.length ?? 0;
  const countLabel = (label: string, count: number) => (count ? `${label} · ${count}` : label);

  const tabs = (
    <Segmented<Tab>
      label={t('leaveRequests.show')}
      className={wide ? 'w-compare' : undefined}
      options={[
        {
          value: 'open',
          label: countLabel(
            t('leaveRequests.open'),
            who === 'teachers' ? teacherCount : studentCount,
          ),
        },
        { value: 'decided', label: t('leaveRequests.decided') },
      ]}
      value={tab}
      onChange={setTab}
    />
  );

  return (
    <OfficePage>
      {wide ? (
        <View className="flex-row flex-wrap items-center gap-3">
          <Segmented<Who>
            label={t('teacherLeave.staff.who')}
            className="w-seg"
            options={[
              {
                value: 'students',
                label: countLabel(t('teacherLeave.staff.students'), studentCount),
              },
              {
                value: 'teachers',
                label: countLabel(t('teacherLeave.staff.teachers'), teacherCount),
              },
            ]}
            value={who}
            onChange={setWho}
          />
          {tabs}
        </View>
      ) : who === 'teachers' ? (
        <>
          <View className="flex-row">
            <Button
              label={t('leaveRequests.title')}
              icon={ArrowLeft}
              variant="ghost"
              size="sm"
              onPress={() => setWho('students')}
            />
          </View>
          {tabs}
        </>
      ) : (
        <>
          {tabs}
          <Pressable
            accessibilityRole="button"
            onPress={() => setWho('teachers')}
            className="flex-row items-center gap-2.5 rounded-card bg-accent-soft p-3 hover:opacity-90 active:opacity-80"
          >
            <Icon icon={UserRoundX} size={20} tone="accent" />
            <Text variant="label" className="flex-1 font-bold">
              {teacherCount
                ? t('leaveRequests.teacherLeaveCount', { count: teacherCount })
                : t('leaveRequests.teacherLeave')}
            </Text>
            <Icon icon={ChevronRight} size={20} tone="muted" />
          </Pressable>
        </>
      )}
      {who === 'teachers' ? (
        loading ? null : (
          <StaffTeacherLeave
            branchId={branchId}
            canDecide={canDecide}
            open={tab === 'open'}
            initialId={params.who === 'teachers' ? params.id : undefined}
          />
        )
      ) : (
        <StudentLeave
          branchId={branchId}
          loading={loading}
          canDecide={canDecide}
          open={tab === 'open'}
          initialId={params.who === 'teachers' ? undefined : params.id}
        />
      )}
    </OfficePage>
  );
}

function StudentLeave({
  branchId,
  loading,
  canDecide,
  open,
  initialId,
}: {
  branchId: string | null;
  loading: boolean;
  canDecide: boolean;
  open: boolean;
  initialId?: string;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const list = useLeaveRequests(branchId, open, !loading);
  useLeaveRealtime(branchId, !loading);

  const rows = list.data ?? [];
  const current = rows.find((row) => row.id === selected) ?? rows[0] ?? null;
  const empty = (
    <EmptyState
      icon={CalendarOff}
      message={open ? t('leaveRequests.noneOpen') : t('leaveRequests.noneDecided')}
    />
  );

  return (
    <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
      {rows.length === 0 ? (
        empty
      ) : wide ? (
        <View className="flex-row items-start gap-4.5">
          <Card padded={false} className="w-console-list">
            {rows.map((row, index) => (
              <ListItem
                key={row.id}
                left={<Avatar name={row.fullName} size="sm" tone="soft" />}
                title={row.fullName}
                subtitle={`${formatDateRange(row.fromDate, row.toDate)} · ${row.batchName}`}
                right={<LeaveStatusLabel status={row.status} />}
                onPress={() => setSelected(row.id)}
                divider={index > 0}
                className={row.id === current?.id ? 'bg-accent-soft' : undefined}
              />
            ))}
          </Card>
          <View className="min-w-0 flex-1">
            {current ? (
              <RequestCard key={current.id} request={current} canDecide={canDecide} />
            ) : null}
          </View>
        </View>
      ) : (
        <View className="gap-3">
          {rows.map((row) => (
            <RequestCard key={row.id} request={row} canDecide={canDecide} />
          ))}
        </View>
      )}
    </QueryView>
  );
}

/**
 * One request. Phones (canvas A-LeaveRequests card): avatar, name, batch
 * and when asked; the days, lectures and reason; the parent with Call;
 * the call note and Reject / Approve. Wide (W-A-LeaveRequests): the same
 * with a 72 avatar, the days in a grey box.
 */
function RequestCard({ request, canDecide }: { request: LeaveRequest; canDecide: boolean }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const decide = useDecideLeave();
  const error = useSaveError(decide.error);
  const { control, handleSubmit } = useForm<DecisionForm>({
    resolver: zodResolver(decisionSchema),
    defaultValues: { callNote: '' },
  });
  const phone = request.parentPhone ?? request.studentPhone;
  const send = (approve: boolean) =>
    void handleSubmit((values) =>
      decide.mutate(
        { id: request.id, approve, callNote: values.callNote },
        {
          onSuccess: () =>
            toast.show(
              approve ? t('leaveRequests.approvedToast') : t('leaveRequests.rejectedToast'),
              'success',
            ),
        },
      ),
    )();
  const lectures = t('leaveRequests.lectures', { count: request.lectures });

  return (
    <Card className={wide ? 'gap-3.5' : 'gap-2.5'}>
      <View className="flex-row items-center gap-3">
        <Avatar name={request.fullName} size={wide ? 'lg' : 'sm'} tone={wide ? 'accent' : 'soft'} />
        <View className="min-w-0 flex-1">
          {wide ? (
            <Heading variant="heading">{request.fullName}</Heading>
          ) : (
            <Text variant="bodyStrong">{request.fullName}</Text>
          )}
          <Text variant={wide ? 'small' : 'caption'} tone="muted">
            {`${request.admissionNo} · ${request.batchName} · ${t('leaveRequests.asked', {
              when: formatMoment(request.createdAt),
            })}`}
          </Text>
        </View>
        {request.status === 'pending' ? null : <LeaveStatusLabel status={request.status} />}
      </View>
      {wide ? (
        <Card tone="subtle" className="gap-1">
          <Text variant="heading" className="font-bold">
            {formatDateRange(request.fromDate, request.toDate)}
          </Text>
          <Text variant="small" tone="secondary">
            {lectures}
          </Text>
          <Text variant="small" tone="secondary">
            {request.reason}
          </Text>
        </Card>
      ) : (
        <View>
          <Text variant="bodyStrong">{formatDateRange(request.fromDate, request.toDate)}</Text>
          <Text variant="small" tone="secondary">
            {lectures}
          </Text>
          <Text variant="small" tone="secondary">
            {request.reason}
          </Text>
        </View>
      )}
      {request.status === 'pending' ? (
        <>
          <View className="flex-row items-center gap-2 rounded-lg bg-subtle px-2.5 py-2">
            <View className="min-w-0 flex-1">
              <Text variant="small" tone="secondary">
                {request.parentPhone
                  ? t('leaveRequests.parent', { name: request.parentName ?? '' })
                  : t('leaveRequests.studentPhone')}
              </Text>
              <Text variant="small" tone="muted">
                {phone ?? t('leaveRequests.noPhone')}
              </Text>
            </View>
            {phone ? (
              <Button
                label={t('leaveRequests.call')}
                icon={Phone}
                variant="secondary"
                size="sm"
                onPress={() => void Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
              />
            ) : null}
          </View>
          {canDecide ? (
            <>
              <FormTextField
                control={control}
                name="callNote"
                label={t('leaveRequests.callNote')}
                hint={t('leaveRequests.callNoteHint')}
                multiline
                maxLength={300}
              />
              {error ? (
                <Text tone="error" accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}
              <View className="flex-row gap-2.5">
                <Button
                  label={t('leaveRequests.reject')}
                  variant="danger"
                  className="flex-1"
                  loading={decide.isPending && decide.variables?.approve === false}
                  disabled={decide.isPending}
                  onPress={() => send(false)}
                />
                <Button
                  label={t('leaveRequests.approve')}
                  icon={Check}
                  className={wide ? 'flex-2' : 'flex-1'}
                  loading={decide.isPending && decide.variables?.approve === true}
                  disabled={decide.isPending}
                  onPress={() => send(true)}
                />
              </View>
            </>
          ) : (
            <Text variant="small" tone="secondary">
              {t('leaveRequests.readOnly')}
            </Text>
          )}
        </>
      ) : request.status === 'withdrawn' ? (
        <Text variant="small" tone="secondary">
          {t('leaveRequests.withdrawnHint')}
        </Text>
      ) : (
        <View className="gap-1">
          <Text variant="label" tone="secondary">
            {t('leaveRequests.callNote')}
          </Text>
          <Text>{request.callNote ?? ''}</Text>
          {request.decidedAt ? (
            <Text variant="small" tone="muted">
              {t('leaveRequests.decidedBy', {
                name: request.decidedByName ?? t('leaveRequests.someone'),
                when: formatMoment(request.decidedAt),
              })}
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}
