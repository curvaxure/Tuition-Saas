import { router } from 'expo-router';
import { MessageCircle, MessageCircleQuestion, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, ListItem, Segmented, StatusLabel, Text } from '@/components/ui';
import { PanelCard, TeacherPage, useWide } from '@/features/teacher/parts';
import { useTeacherDoubts, type TeacherDoubt } from '@/features/teacher/queries';
import { cn } from '@/lib/cn';
import { formatDate, istDate } from '@/lib/dates';
import { useFeature } from '@/lib/useFeature';

import { DoubtThread } from './DoubtScreen';
import { doubtPath } from './DoubtsTab';
import { useDoubt } from './queries';

type Tab = 'waiting' | 'answered';

const isWaiting = (row: Pick<TeacherDoubt, 'answeredAt' | 'hidden'>) =>
  row.answeredAt === null && !row.hidden;

/** Not answered (amber), answered (green) or hidden by the office (grey). */
function TeacherDoubtStatus({ row, short = false }: { row: TeacherDoubt; short?: boolean }) {
  const { t } = useTranslation();
  if (row.hidden) return <StatusLabel status="cancelled" label={t('doubts.status.hidden')} />;
  return row.answeredAt ? (
    <StatusLabel status="marked" label={t('doubts.status.answered')} />
  ) : (
    <StatusLabel
      status="notYet"
      label={short ? t('doubts.status.waiting') : t('doubts.teacher.notAnswered')}
    />
  );
}

/**
 * The teacher's Doubts across every batch and subject they teach (canvas
 * T-Doubts, W-T-Doubts): Waiting / Answered, newest activity first. Phones
 * open a doubt on its own page; wide screens show the list beside the open
 * doubt with its answer box.
 */
export function TeacherDoubtsScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const enabled = useFeature('doubtForum');
  const doubts = useTeacherDoubts(enabled);
  const [tab, setTab] = useState<Tab>('waiting');
  const [openId, setOpenId] = useState<string | null>(null);
  const waitingCount = doubts.rows.filter(isWaiting).length;
  const rows = doubts.rows.filter((row) => (tab === 'waiting') === isWaiting(row));

  if (!enabled) {
    return (
      <TeacherPage>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </TeacherPage>
    );
  }

  const tabs = (
    <Segmented
      label={t('doubts.teacher.show')}
      options={[
        { value: 'waiting', label: t('doubts.teacher.waiting') },
        { value: 'answered', label: t('doubts.teacher.answered') },
      ]}
      value={tab}
      onChange={(value) => {
        setTab(value);
        setOpenId(null);
      }}
    />
  );
  const empty = (
    <EmptyState
      icon={MessageCircleQuestion}
      message={
        tab === 'waiting' ? t('doubts.teacher.noneWaiting') : t('doubts.teacher.noneAnswered')
      }
    />
  );
  const sub = (
    <Text variant="small" tone="muted" className="font-medium">
      {t('doubts.teacher.waitingForYou', { count: waitingCount })}
    </Text>
  );

  if (wide) {
    const selected = rows.find((row) => row.id === openId) ?? rows[0] ?? null;
    return (
      <TeacherPage>
        {sub}
        <View className="flex-row items-start gap-4.5">
          <View className="w-console-list gap-3">
            {tabs}
            <QueryView pending={doubts.isPending} error={doubts.isError} onRetry={doubts.refetch}>
              {rows.length === 0 ? (
                empty
              ) : (
                <Card padded={false}>
                  {rows.map((row, index) => (
                    <WideRow
                      key={row.id}
                      row={row}
                      divider={index > 0}
                      selected={row.id === selected?.id}
                      onPress={() => setOpenId(row.id)}
                    />
                  ))}
                </Card>
              )}
            </QueryView>
          </View>
          <View className="min-w-0 flex-1 gap-3">
            {selected ? <OpenDoubt id={selected.id} onDeleted={() => setOpenId(null)} /> : null}
          </View>
        </View>
      </TeacherPage>
    );
  }

  return (
    <TeacherPage>
      {sub}
      {tabs}
      <QueryView pending={doubts.isPending} error={doubts.isError} onRetry={doubts.refetch}>
        {rows.length === 0 ? empty : rows.map((row) => <DoubtCard key={row.id} row={row} />)}
      </QueryView>
    </TeacherPage>
  );
}

const who = (row: TeacherDoubt) =>
  [row.studentName, `${row.batchName} ${row.subjectName}`, formatDate(istDate(row.createdAt))].join(
    ' · ',
  );

/** Canvas T-Doubts card: who, class and date with the status, then the question. */
const DoubtCard = memo(function DoubtCard({ row }: { row: TeacherDoubt }) {
  const { t } = useTranslation();
  return (
    <Card onPress={() => router.push(doubtPath('teacher', row.id))} accessibilityLabel={row.body}>
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="caption" tone="muted" numberOfLines={1} className="flex-1">
          {who(row)}
        </Text>
        <TeacherDoubtStatus row={row} />
      </View>
      <Text variant="bodyStrong" numberOfLines={3}>
        {row.body}
      </Text>
      {row.replies > 0 ? (
        <Text variant="small" tone="muted">
          {t('doubts.replies', { count: row.replies })}
        </Text>
      ) : null}
    </Card>
  );
});

/** Canvas W-T-Doubts list row; the open doubt is tinted yellow. */
const WideRow = memo(function WideRow({
  row,
  divider,
  selected,
  onPress,
}: {
  row: TeacherDoubt;
  divider: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.body}
      aria-selected={selected}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3',
        divider && 'border-t border-default',
        selected ? 'bg-accent-soft' : 'hover:bg-subtle active:bg-subtle',
      )}
    >
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {row.body}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {[
            row.studentName,
            row.batchName,
            row.replies > 0 ? t('doubts.replies', { count: row.replies }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <TeacherDoubtStatus row={row} short />
    </Pressable>
  );
});

function OpenDoubt({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const { t } = useTranslation();
  const doubt = useDoubt(id);
  return (
    <QueryView pending={doubt.isPending} error={doubt.isError} onRetry={() => void doubt.refetch()}>
      {doubt.data ? (
        <DoubtThread doubt={doubt.data} onDeleted={onDeleted} />
      ) : (
        <EmptyState icon={X} message={t('doubts.notFound')} />
      )}
    </QueryView>
  );
}

/**
 * Web Today's "Doubts waiting" panel (canvas W-T-Doubts rows: a blue chat
 * tile, the question, who and which batch). Hidden when none wait.
 */
export function DoubtsWaitingPanel() {
  const { t } = useTranslation();
  const enabled = useFeature('doubtForum');
  const doubts = useTeacherDoubts(enabled);
  const waiting = doubts.rows.filter(isWaiting).slice(0, 5);
  if (!enabled || waiting.length === 0) return null;
  return (
    <PanelCard title={t('doubts.teacher.waitingTitle')}>
      {waiting.map((row, index) => (
        <ListItem
          key={row.id}
          divider={index > 0}
          icon={MessageCircle}
          iconTone="b"
          title={row.body}
          subtitle={`${row.studentName} · ${row.batchName}`}
          onPress={() => router.push(doubtPath('teacher', row.id))}
        />
      ))}
    </PanelCard>
  );
}
