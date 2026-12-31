import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSaveError } from '@/components/formFields';
import { Button, Card, Text, TextField, useToast } from '@/components/ui';
import { formatIstSlot, formatMoment } from '@/lib/dates';
import type { LectureChangeRequest } from '@/services/policiesApi';

import { useDecideLectureChange, useLectureRequests } from './queries';

/**
 * Office (timetable permission) and Centre head: teachers' requests to
 * cancel or move their own lecture, on top of the Timetable page. Shows
 * nothing when none are waiting.
 */
export function LectureRequestsQueue({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const requests = useLectureRequests(branchId, 'pending');
  const rows = requests.data ?? [];
  if (rows.length === 0) return null;
  return (
    <View className="gap-2">
      <Text variant="caption" tone="muted" className="uppercase">
        {t('policies.requests.title')}
      </Text>
      <Card padded={false}>
        {rows.map((row, index) => (
          <RequestRow key={row.id} request={row} first={index === 0} />
        ))}
      </Card>
    </View>
  );
}

function RequestRow({ request, first }: { request: LectureChangeRequest; first: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const decide = useDecideLectureChange();
  const error = useSaveError(decide.error);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const values = {
    teacher: request.teacherName,
    subject: request.subjectName,
    batch: request.batchName,
    // Lecture times in IST whatever the device's zone, with the day and end time.
    when: request.lectureStartsAt
      ? formatIstSlot(request.lectureStartsAt, request.lectureEndsAt)
      : formatMoment(request.createdAt),
    to: request.newStartsAt ? formatIstSlot(request.newStartsAt, request.newEndsAt) : '',
  };

  return (
    <View className={`gap-2 px-4 py-3 ${first ? '' : 'border-t border-default'}`}>
      <Text variant="bodyStrong">
        {request.kind === 'cancel'
          ? t('policies.requests.cancel', values)
          : t('policies.requests.move', values)}
      </Text>
      <Text variant="small" tone="secondary">
        {t('policies.requests.reason', { reason: request.reason })}
      </Text>
      {declining ? (
        <TextField
          label={t('policies.requests.declineReason')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {declining ? (
          <>
            <Button
              label={t('policies.requests.decline')}
              variant="danger"
              loading={decide.isPending}
              disabled={note.trim().length < 3}
              onPress={() =>
                decide.mutate(
                  { id: request.id, approve: false, note: note.trim() },
                  { onSuccess: () => toast.show(t('policies.requests.declined')) },
                )
              }
            />
            <Button
              label={t('common.cancel')}
              variant="outline"
              onPress={() => setDeclining(false)}
            />
          </>
        ) : (
          <>
            <Button
              label={t('policies.requests.approve')}
              loading={decide.isPending}
              onPress={() =>
                decide.mutate(
                  { id: request.id, approve: true },
                  { onSuccess: () => toast.show(t('policies.requests.approved')) },
                )
              }
            />
            <Button
              label={t('policies.requests.decline')}
              variant="outline"
              onPress={() => setDeclining(true)}
            />
          </>
        )}
      </View>
    </View>
  );
}
