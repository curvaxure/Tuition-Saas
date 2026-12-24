import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Card, EmptyState, ListItem, useToast } from '@/components/ui';
import type { CatalogEntry, CatalogTable } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader, PageBody } from '@/components/editor';
import { useCatalog, useSaveCatalogEntry } from './queries';
import { catalogSchema, type CatalogForm } from './schema';

/**
 * SuperAdmin: boards (CBSE, State Board…) and mediums (English,
 * Marathi…). Two separate lists shared by every branch; a batch picks one
 * of each, so any board can go with any medium.
 */
export function CatalogScreen() {
  return (
    <PageBody>
      <CatalogSection table="boards" />
      <CatalogSection table="mediums" />
    </PageBody>
  );
}

function CatalogSection({ table }: { table: CatalogTable }) {
  const { t } = useTranslation();
  const list = useCatalog(table);
  const [editing, setEditing] = useState<CatalogEntry | 'new' | null>(null);

  return (
    <View className="gap-3">
      <SectionHeader
        title={t(`setup.${table}.title`)}
        actionLabel={editing ? undefined : t(`setup.${table}.add`)}
        onAction={() => setEditing('new')}
      />
      {editing ? (
        <CatalogEditor
          key={editing === 'new' ? 'new' : editing.id}
          table={table}
          entry={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {list.data?.length ? (
          <Card padded={false}>
            {list.data.map((entry) => (
              <ListItem
                key={entry.id}
                title={entry.name}
                subtitle={entry.isActive ? undefined : t('setup.inactive')}
                onPress={() => setEditing(entry)}
              />
            ))}
          </Card>
        ) : (
          <EmptyState icon={BookOpen} message={t(`setup.${table}.empty`)} />
        )}
      </QueryView>
    </View>
  );
}

function CatalogEditor({
  table,
  entry,
  onDone,
}: {
  table: CatalogTable;
  entry: CatalogEntry | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveCatalogEntry(table);
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<CatalogForm, unknown, z.output<typeof catalogSchema>>({
    resolver: zodResolver(catalogSchema),
    defaultValues: { name: entry?.name ?? '', isActive: entry?.isActive ?? true },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: entry?.id ?? null, input: values });
    } catch {
      return; // shown from save.error
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t(entry ? `setup.${table}.edit` : `setup.${table}.add`)}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField control={control} name="name" label={t(`setup.${table}.name`)} />
      {entry ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
    </EditorCard>
  );
}
