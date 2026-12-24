import { useLocalSearchParams } from 'expo-router';
import { Award } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { QueryView } from '@/components/editor';
import { SubjectBadge } from '@/components/SubjectArt';
import { EmptyState, StatusLabel, Text } from '@/components/ui';
import { attendanceYearStart, summarise } from '@/features/attendance/MyAttendanceScreen';
import { useStudentAttendance } from '@/features/attendance/queries';
import { useExamResults } from '@/features/exams/queries';
import { useAcademicYears } from '@/features/shell/queries';
import { cn } from '@/lib/cn';
import { addDays, formatDayShort, formatIstTime, istDate, todayIst } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { ExamResult } from '@/services/examsApi';
import type { Child } from '@/services/parentApi';
import { subjectColour } from '@/theme/subjects';
import { useTheme } from '@/theme/ThemeProvider';

import {
  bySubject,
  examScore,
  lectureStatus,
  publishedExams,
  shortExamName,
  subjectPercent,
} from './logic';
import { ParentFrame } from './ParentFrame';
import { Bar, Body, Eyebrow, Panel, Row, Segmented } from './parts';
import { useChildLectures } from './queries';

type Tab = 'attendance' | 'results';

/** Progress (canvas P-Progress, W-P-Progress): attendance and results of the child shown. */
export function ParentProgressScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'results' ? 'results' : 'attendance');
  const wide = useBreakpoint() !== 'phone';
  return (
    <ParentFrame
      title={t('nav.progress')}
      wideSub={(child) =>
        child
          ? [child.fullName, child.className ?? child.batchName].filter(Boolean).join(' · ')
          : undefined
      }
    >
      {(child) =>
        wide ? (
          <WideProgress child={child} />
        ) : (
          <Body>
            <Segmented
              label={t('nav.progress')}
              value={tab}
              onChange={setTab}
              options={[
                { value: 'attendance', label: t('parent.progress.attendance') },
                { value: 'results', label: t('parent.progress.results') },
              ]}
            />
            {tab === 'attendance' ? <AttendanceTab child={child} /> : <ResultsTab child={child} />}
          </Body>
        )
      }
    </ParentFrame>
  );
}

function useYearMarks(child: Child) {
  const today = todayIst();
  const years = useAcademicYears();
  return useStudentAttendance(child.studentId, attendanceYearStart(years.data ?? [], today), today);
}

function AttendanceTab({ child }: { child: Child }) {
  const { t } = useTranslation();
  const marks = useYearMarks(child);
  const today = todayIst();
  const recent = useChildLectures(child.studentId, addDays(today, -13), today);
  const summary = summarise(marks.data ?? []);
  const subjects = bySubject(marks.data ?? []);
  const lectures = [...(recent.data ?? [])].reverse().slice(0, 8);

  return (
    <QueryView pending={marks.isPending} error={marks.isError} onRetry={() => void marks.refetch()}>
      <View className="gap-3.5">
        <Panel tone="yellow" className="flex-row items-center gap-4">
          <Ring percent={summary.percent ?? 0} />
          <View className="min-w-0 flex-1">
            <Text className="font-extrabold text-title text-on-accent">
              {summary.percent === null
                ? t('parent.progress.noMarks')
                : t('parent.progress.attended', { percent: summary.percent })}
            </Text>
            <Text className="font-medium text-small text-on-accent">
              {t('parent.progress.summary', {
                attended: summary.attended,
                count: summary.marked,
                late: summary.late,
                absent: summary.absent,
              })}
            </Text>
          </View>
        </Panel>
        {subjects.length > 0 ? (
          <>
            <Eyebrow>{t('parent.progress.bySubject')}</Eyebrow>
            <Panel className="gap-3.5">
              {subjects.map((s) => (
                <View key={s.subjectName} className="gap-1.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="min-w-0 flex-1 flex-row items-center gap-2">
                      <View
                        aria-hidden
                        className="h-6 w-6 rounded-md"
                        style={{ backgroundColor: subjectColour(s.subjectName) }}
                      />
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {s.subjectName}
                      </Text>
                    </View>
                    <Text variant="small" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
                      {t('parent.progress.subjectLine', {
                        attended: s.attended,
                        count: s.marked,
                        percent: s.percent,
                      })}
                    </Text>
                  </View>
                  <Bar
                    value={s.percent / 100}
                    label={s.subjectName}
                    colour={subjectColour(s.subjectName)}
                  />
                </View>
              ))}
            </Panel>
          </>
        ) : null}
        <Eyebrow>{t('parent.progress.recent')}</Eyebrow>
        <Panel flat>
          {lectures.length === 0 ? (
            <Row first title={t('parent.progress.noLectures')} />
          ) : (
            lectures.map((lecture, index) => (
              <Row
                key={lecture.lectureId}
                first={index === 0}
                left={<SubjectBadge name={lecture.subjectName} />}
                title={`${lecture.subjectName} · ${formatDayShort(istDate(lecture.startsAt))}`}
                sub={[formatIstTime(lecture.startsAt), lecture.teacherName]
                  .filter(Boolean)
                  .join(' · ')}
                right={<StatusLabel status={lectureStatus(lecture)} />}
              />
            ))
          )}
        </Panel>
      </View>
    </QueryView>
  );
}

const RING = 76;
const STROKE = 9;

/** Canvas `.ring`: the attendance percent as an ink arc on a pale track. */
function Ring({ percent }: { percent: number }) {
  const { colors } = useTheme();
  const r = (RING - STROKE) / 2;
  const length = 2 * Math.PI * r;
  return (
    <View aria-hidden>
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={r}
          stroke={colors['--bg-surface']}
          strokeWidth={STROKE}
          fill="none"
          opacity={0.6}
        />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={r}
          stroke={colors['--text-primary']}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${(length * Math.min(100, Math.max(0, percent))) / 100} ${length}`}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
    </View>
  );
}

function ResultsTab({ child }: { child: Child }) {
  const { t } = useTranslation();
  const results = useExamResults(child.studentId);
  const exams = publishedExams(results.data ?? []);
  const latest = exams.at(-1) ?? null;
  return (
    <QueryView
      pending={results.isPending}
      error={results.isError}
      onRetry={() => void results.refetch()}
    >
      {exams.length === 0 ? (
        <EmptyState icon={Award} message={t('parent.progress.noResults')} />
      ) : (
        <View className="gap-3.5">
          <Panel>
            <View className="flex-row items-center justify-between">
              <Text className="font-semibold text-heading">{t('parent.progress.thisYear')}</Text>
            </View>
            <ExamChart exams={exams} />
          </Panel>
          {latest ? <ExamCard exam={latest} /> : null}
        </View>
      )}
    </QueryView>
  );
}

/** Canvas results chart: one bar per published exam, the latest in ink. */
function ExamChart({ exams }: { exams: ExamResult[] }) {
  const shown = exams.slice(-6);
  return (
    <View className="flex-row items-end gap-2 pt-2" style={{ height: 170 }}>
      {shown.map((exam, index) => {
        const percent = examScore(exam)?.percent ?? 0;
        const last = index === shown.length - 1;
        return (
          <View key={exam.examId} className="h-full flex-1 items-center justify-end gap-1.5">
            <Text variant="caption" className="font-bold" style={{ fontVariant: ['tabular-nums'] }}>
              {`${percent}%`}
            </Text>
            <View
              accessibilityLabel={`${exam.name}: ${percent}%`}
              className={cn('w-full rounded-t-lg', last ? 'bg-ink' : 'bg-accent')}
              style={{ maxWidth: 44, height: Math.max(6, percent * 1.3) }}
            />
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {shortExamName(exam.name)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function ExamCard({ exam }: { exam: ExamResult }) {
  const { t } = useTranslation();
  const score = examScore(exam);
  return (
    <>
      <View className="mt-1.5 flex-row items-center justify-between">
        <Eyebrow flush>
          {t('parent.progress.examLine', { name: exam.name, percent: score?.percent ?? 0 })}
        </Eyebrow>
        <StatusLabel status="approved" label={t('parent.progress.published')} />
      </View>
      <Panel flat>
        {exam.subjects.map((s, index) => (
          <Row
            key={s.subjectName}
            first={index === 0}
            left={<SubjectBadge name={s.subjectName} />}
            title={s.subjectName}
            sub={
              s.entered
                ? `${s.absent ? 0 : (s.marks ?? 0)} / ${s.maxMarks}`
                : t('parent.progress.notEntered')
            }
            right={
              <Text className="font-bold">
                {subjectPercent(s) === null ? '–' : `${subjectPercent(s)}%`}
              </Text>
            }
          />
        ))}
        {score ? (
          <Row
            title={t('parent.progress.total')}
            right={
              <Text className="font-bold" style={{ fontVariant: ['tabular-nums'] }}>
                {`${score.marks} / ${score.max}`}
              </Text>
            }
          />
        ) : null}
      </Panel>
    </>
  );
}

/** W-P-Progress: three stat tiles, attendance by subject and the latest exam side by side. */
function WideProgress({ child }: { child: Child }) {
  const { t } = useTranslation();
  const marks = useYearMarks(child);
  const results = useExamResults(child.studentId);
  const summary = summarise(marks.data ?? []);
  const subjects = bySubject(marks.data ?? []);
  const exams = publishedExams(results.data ?? []);
  const latest = exams.at(-1) ?? null;
  const before = exams.at(-2) ?? null;
  const score = latest ? examScore(latest) : null;
  const prev = before ? examScore(before) : null;
  return (
    <Body wide>
      <View className="mt-2 flex-row gap-4">
        <Tile
          yellow
          label={t('parent.progress.thisYearAttendance')}
          value={summary.percent === null ? '–' : `${summary.percent}%`}
          sub={t('parent.home.lectures', { attended: summary.attended, count: summary.marked })}
        />
        <Tile
          label={t('parent.progress.absent')}
          value={String(summary.absent)}
          sub={t('parent.progress.onLeave', { count: summary.onLeave })}
        />
        <Tile
          label={t('parent.home.lastResult')}
          value={score ? `${score.percent}%` : '–'}
          sub={
            latest
              ? prev && score
                ? t(
                    score.percent > prev.percent
                      ? 'parent.progress.upFrom'
                      : score.percent < prev.percent
                        ? 'parent.progress.downFrom'
                        : 'parent.progress.sameAs',
                    { name: latest.name, percent: prev.percent },
                  )
                : latest.name
              : t('parent.home.noResult')
          }
        />
      </View>
      <View className="flex-row items-start gap-4">
        <Panel className="min-w-0 flex-1 gap-0 p-0">
          <Text className="px-4 pb-2 pt-4 font-semibold text-heading">
            {t('parent.progress.bySubjectTitle')}
          </Text>
          <TableHead
            cols={[t('common.subject'), t('parent.progress.present'), t('parent.progress.percent')]}
          />
          {subjects.map((s) => (
            <TableRow
              key={s.subjectName}
              subject={s.subjectName}
              cells={[
                t('parent.progress.ofCount', { attended: s.attended, count: s.marked }),
                `${s.percent}%`,
              ]}
            />
          ))}
        </Panel>
        <Panel className="min-w-0 flex-1 gap-0 p-0">
          {latest && score ? (
            <>
              <View className="flex-row items-center justify-between px-4 pb-2 pt-4">
                <Text className="font-semibold text-heading">{latest.name}</Text>
                <StatusLabel status="approved" label={t('parent.progress.published')} />
              </View>
              <TableHead
                cols={[
                  t('common.subject'),
                  t('parent.progress.marks'),
                  t('parent.progress.percent'),
                ]}
              />
              {latest.subjects.map((s) => (
                <TableRow
                  key={s.subjectName}
                  subject={s.subjectName}
                  cells={[
                    s.entered ? `${s.absent ? 0 : (s.marks ?? 0)} / ${s.maxMarks}` : '–',
                    subjectPercent(s) === null ? '–' : `${subjectPercent(s)}%`,
                  ]}
                />
              ))}
              <TableRow
                bold
                subject={t('parent.progress.total')}
                cells={[`${score.marks} / ${score.max}`, `${score.percent}%`]}
              />
            </>
          ) : (
            <View className="p-4">
              <Text tone="muted">{t('parent.progress.noResults')}</Text>
            </View>
          )}
        </Panel>
      </View>
    </Body>
  );
}

function Tile({
  label,
  value,
  sub,
  yellow = false,
}: {
  label: string;
  value: string;
  sub: string;
  yellow?: boolean;
}) {
  return (
    <Panel tone={yellow ? 'yellow' : 'plain'} className="min-w-0 flex-1 gap-1">
      <Text variant="caption" className={yellow ? 'text-on-accent' : 'text-muted'}>
        {label}
      </Text>
      <Text
        className="font-extrabold text-stat text-on-accent"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {value}
      </Text>
      <Text
        variant="caption"
        className={yellow ? 'text-on-accent' : 'text-muted'}
        numberOfLines={1}
      >
        {sub}
      </Text>
    </Panel>
  );
}

function TableHead({ cols }: { cols: string[] }) {
  return (
    <View className="flex-row border-b border-default px-3.5 py-2">
      {cols.map((col, index) => (
        <Text
          key={col}
          variant="caption"
          tone="muted"
          className={cn('font-bold uppercase tracking-wide', index === 0 ? 'flex-1' : 'w-28')}
        >
          {col}
        </Text>
      ))}
    </View>
  );
}

function TableRow({
  subject,
  cells,
  bold = false,
}: {
  subject: string;
  cells: string[];
  bold?: boolean;
}) {
  return (
    <View className="min-h-12 flex-row items-center border-b border-default px-3.5 py-3">
      <View className="min-w-0 flex-1 flex-row items-center gap-2">
        {bold ? null : (
          <View
            aria-hidden
            className="h-6 w-6 rounded-md"
            style={{ backgroundColor: subjectColour(subject) }}
          />
        )}
        <Text className={bold ? 'font-bold' : undefined} numberOfLines={1}>
          {subject}
        </Text>
      </View>
      {cells.map((cell, index) => (
        <Text
          key={index}
          className={cn('w-28', bold && 'font-bold')}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}
