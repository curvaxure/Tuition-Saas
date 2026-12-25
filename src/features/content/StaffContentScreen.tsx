// Office Content (canvas A-Content, W-A-Content): the batches and subjects
// of the branch with their notes, recordings and class notes. Phones: the
// blue "shared with each teacher" note, class chips and two subject tiles
// to a row (the batch on the coloured band, the subject and counts under
// it); a tile opens the subject page. Wide: class chips and a search over
// a 340 px list of subjects beside the picked subject's content.
import { router } from 'expo-router';
import { BookOpen, Building2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text as RNText, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { SubjectBadge } from '@/components/SubjectArt';
import { Card, Chip, EmptyState, ListItem, SearchField, Text } from '@/components/ui';
import { useBatches } from '@/features/setup/queries';
import { cn } from '@/lib/cn';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { ContentSubject } from '@/services/contentApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

import { useContentScope } from './ContentHomeScreen';
import { useContentSubjects } from './queries';
import { SharedNote, SubjectContentBody } from './SubjectContentScreen';

const keyOf = (s: ContentSubject) => `${s.batchId}:${s.subjectId}`;

export function StaffContentScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const scope = useContentScope('staff');
  const subjects = useContentSubjects(scope.branchId, scope.yearId, scope.ready);
  const batches = useBatches(scope.branchId, scope.yearId ?? undefined);
  const [klass, setKlass] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const classOf = useMemo(() => {
    const map = new Map<string, { name: string; order: number }>();
    for (const b of batches.data ?? [])
      map.set(b.id, { name: b.className, order: b.classSortOrder });
    return map;
  }, [batches.data]);
  const all = subjects.data ?? [];
  const classes = [
    ...new Map(
      all
        .map((s) => classOf.get(s.batchId))
        .filter((c): c is { name: string; order: number } => c !== undefined)
        .map((c) => [c.name, c.order] as const),
    ).entries(),
  ].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  const rows = all.filter(
    (s) =>
      (klass === 'all' || classOf.get(s.batchId)?.name === klass) &&
      matchesText(query, [s.subjectName, s.batchName]),
  );
  const detail = (s: ContentSubject) => {
    const total = s.notes + s.recordings + s.classNotes;
    return total === 0
      ? t('content.nothingYet')
      : t('content.counts', {
          notes: s.notes,
          recordings: s.recordings,
          classNotes: s.classNotes,
        });
  };
  const open = (s: ContentSubject) =>
    router.push({
      pathname: '/staff/content/[batchId]/[subjectId]',
      params: { batchId: s.batchId, subjectId: s.subjectId },
    } as never);

  const chips =
    classes.length > 1 ? (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0">
        <View
          className="flex-row gap-2"
          accessibilityRole="radiogroup"
          accessibilityLabel={t('content.office.classes')}
        >
          <Chip
            label={t('content.office.allClasses')}
            selected={klass === 'all'}
            onPress={() => setKlass('all')}
          />
          {classes.map(([name]) => (
            <Chip
              key={name}
              label={name}
              selected={klass === name}
              onPress={() => setKlass(name)}
            />
          ))}
        </View>
      </ScrollView>
    ) : null;

  const body = scope.needsBranch ? (
    <EmptyState icon={Building2} message={t('content.pickBranch')} />
  ) : null;

  if (wide) {
    const current = rows.find((s) => keyOf(s) === picked) ?? rows[0];
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <Text variant="small" tone="muted">
          {t('content.office.about')}
        </Text>
        {body ?? (
          <QueryView
            pending={!scope.ready || subjects.isPending}
            error={subjects.isError}
            onRetry={() => void subjects.refetch()}
          >
            <View className="flex-row items-center gap-2.5">
              {chips}
              <View className="min-w-0 flex-1">
                <SearchField
                  label={t('content.office.find')}
                  value={query}
                  onChangeText={setQuery}
                  clearLabel={t('common.clearSearch')}
                />
              </View>
            </View>
            {all.length === 0 ? (
              <EmptyState icon={BookOpen} message={t('content.home.staffNone')} />
            ) : (
              <View className="flex-row items-start gap-4.5">
                <View className="w-console-list">
                  <Card padded={false}>
                    {rows.map((s, index) => (
                      <ListItem
                        key={keyOf(s)}
                        left={<SubjectBadge name={s.subjectName} />}
                        title={s.subjectName}
                        subtitle={`${s.batchName} · ${detail(s)}`}
                        subtitleLines={2}
                        divider={index > 0}
                        right={<View />}
                        onPress={() => setPicked(keyOf(s))}
                        className={cn(current && keyOf(current) === keyOf(s) && 'bg-accent-soft')}
                      />
                    ))}
                    {rows.length === 0 ? (
                      <View className="p-6">
                        <Text variant="small" tone="muted" className="text-center">
                          {t('common.noMatch')}
                        </Text>
                      </View>
                    ) : null}
                  </Card>
                </View>
                <View className="min-w-0 flex-1">
                  {current ? (
                    <SubjectContentBody
                      key={keyOf(current)}
                      section="staff"
                      batchId={current.batchId}
                      subjectId={current.subjectId}
                      embedded
                    />
                  ) : (
                    <EmptyState icon={BookOpen} message={t('content.office.pick')} />
                  )}
                </View>
              </View>
            )}
          </QueryView>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2">
      <SharedNote text={t('content.office.homeNote')} />
      {body ?? (
        <QueryView
          pending={!scope.ready || subjects.isPending}
          error={subjects.isError}
          onRetry={() => void subjects.refetch()}
        >
          {chips}
          {all.length === 0 ? (
            <EmptyState icon={BookOpen} message={t('content.home.staffNone')} />
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {rows.map((s) => (
                <SubjectTile
                  key={keyOf(s)}
                  subject={s}
                  detail={detail(s)}
                  onPress={() => open(s)}
                />
              ))}
            </View>
          )}
        </QueryView>
      )}
    </ScrollView>
  );
}

/** Canvas A-Content tile: a 70 px band in the subject colour with the batch, then the subject. */
function SubjectTile({
  subject,
  detail,
  onPress,
}: {
  subject: ContentSubject;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${subject.subjectName} · ${subject.batchName}. ${detail}`}
      onPress={onPress}
      className="min-w-0 grow basis-pair overflow-hidden rounded-card border border-default bg-surface active:bg-subtle"
    >
      <View className="h-18 p-2.5" style={{ backgroundColor: subjectColour(subject.subjectName) }}>
        <RNText
          className="font-extrabold text-body"
          style={{ color: SUBJECT_INK }}
          numberOfLines={1}
        >
          {subject.batchName}
        </RNText>
      </View>
      <View className="px-3 py-2.5">
        <Text className="font-bold" numberOfLines={1}>
          {subject.subjectName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}
