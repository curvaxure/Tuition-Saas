import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, Checkbox, Heading, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useSubjects } from '@/features/setup/queries';
import { useBranches } from '@/features/shell/queries';
import { toAppError } from '@/lib/errors';

import { useMyTeaching, useSetMyTeaching } from './queries';

/**
 * "I teach too" (SaaS M5, roles doc "Solo tutor"): the Centre head ticks the
 * subjects they teach. They can then be given batches and lectures like any
 * teacher, and the account menu offers the Teacher view. On the Centre
 * head's own profile, since this is about them.
 */
export function MyTeachingCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { refresh } = useSession();
  const teaching = useMyTeaching();
  const subjects = useSubjects('all');
  const branches = useBranches();
  const save = useSetMyTeaching();
  // Null until they tick something: the saved subjects show until then.
  const [draft, setDraft] = useState<string[] | null>(null);
  const saved = teaching.data?.subjectIds ?? [];
  const picked = draft ?? saved;
  const changed = picked.length !== saved.length || picked.some((id) => !saved.includes(id));
  const several = (branches.data ?? []).length > 1;
  const branchName = (id: string) => branches.data?.find((b) => b.id === id)?.name ?? '';
  const list = (subjects.data ?? []).filter((s) => s.isActive || saved.includes(s.id));

  const submit = () =>
    save.mutate(picked, {
      onSuccess: (result) => {
        setDraft(null);
        toast.show(
          result.teaching ? t('policies.teaching.saved') : t('policies.teaching.stopped'),
          'success',
        );
        void refresh();
      },
      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
    });

  return (
    <Card className="gap-3">
      <View className="gap-1">
        <Heading variant="heading">{t('policies.teaching.title')}</Heading>
        <Text tone="muted">{t('policies.teaching.help')}</Text>
      </View>
      <QueryView
        pending={teaching.isPending || subjects.isPending}
        error={teaching.isError || subjects.isError}
        onRetry={() => {
          void teaching.refetch();
          void subjects.refetch();
        }}
      >
        {list.length === 0 ? (
          <Text tone="muted">{t('policies.teaching.noSubjects')}</Text>
        ) : (
          <View>
            {list.map((subject) => (
              <Checkbox
                key={subject.id}
                label={several ? `${subject.name} · ${branchName(subject.branchId)}` : subject.name}
                checked={picked.includes(subject.id)}
                onChange={(on) =>
                  setDraft(on ? [...picked, subject.id] : picked.filter((id) => id !== subject.id))
                }
              />
            ))}
          </View>
        )}
      </QueryView>
      <Text variant="small" tone="muted">
        {picked.length === 0 ? t('policies.teaching.none') : t('policies.teaching.viewHint')}
      </Text>
      <Button
        label={t('policies.teaching.save')}
        loading={save.isPending}
        disabled={!changed}
        onPress={submit}
        className="self-start"
      />
    </Card>
  );
}
