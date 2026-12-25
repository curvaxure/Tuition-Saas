import { zodResolver } from '@hookform/resolvers/zod';
import { Flag, Languages } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { useToast } from '@/components/ui';
import type { CatalogEntry, CatalogTable } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { ChoiceChips } from '@/components/editor';
import { ManageForm, ManagePage } from './manage';
import { useCatalog, useSaveCatalogEntry } from './queries';
import { catalogSchema, type CatalogForm } from './schema';

/**
 * Centre head: boards (CBSE, State Board…) and mediums (English,
 * Marathi…), canvas SA-Boards. Two separate lists shared by every branch;
 * a batch picks one of each, so any board can go with any medium. Chips
 * switch between the two lists.
 */
export function CatalogScreen() {
  const { t } = useTranslation();
  const [table, setTable] = useState<CatalogTable>('boards');
  const nav = (
    <ChoiceChips<CatalogTable>
      label={t('setup.boards.listsLabel')}
      oneLine
      options={(['boards', 'mediums'] as const).map((value) => ({
        value,
        label: t(`setup.${value}.title`),
      }))}
      value={table}
      onChange={setTable}
    />
  );
  return <CatalogSection key={table} table={table} nav={nav} />;
}

function CatalogSection({ table, nav }: { table: CatalogTable; nav: ReactNode }) {
  const { t } = useTranslation();
  const list = useCatalog(table);
  const save = useSaveCatalogEntry(table);
  const all = list.data ?? [];
  const byId = new Map(all.map((entry) => [entry.id, entry]));
  const status = (entry: CatalogEntry) => t(entry.isActive ? 'setup.active' : 'setup.inactive');

  return (
    <ManagePage
      nav={nav}
      icon={table === 'boards' ? Flag : Languages}
      iconTone="b"
      labels={{
        add: t(`setup.${table}.add`),
        search: t(`setup.${table}.search`),
        count: t(`setup.${table}.count`, { count: all.length }),
        name: t(`setup.${table}.name`),
        pickTitle: t(`setup.${table}.pickTitle`),
        pickBody: t(`setup.${table}.pickBody`),
        empty: t(`setup.${table}.empty`),
        noMatch: t(`setup.${table}.noMatch`),
      }}
      columns={[t('setup.manage.status')]}
      rows={all.map((entry) => ({
        key: entry.id,
        title: entry.name,
        subtitle: status(entry),
        cells: [status(entry)],
      }))}
      pending={list.isPending}
      error={list.isError}
      onRetry={() => void list.refetch()}
      detail={(key) => {
        const entry = byId.get(key);
        if (!entry) return null;
        return {
          title: entry.name,
          subtitle: status(entry),
          fields: [
            { label: t(`setup.${table}.name`), value: entry.name },
            { label: t('setup.manage.status'), value: status(entry) },
          ],
        };
      }}
      form={(key, done) => (
        <CatalogEditor
          key={key ?? 'new'}
          table={table}
          entry={key ? (byId.get(key) ?? null) : null}
          onDone={done}
        />
      )}
      danger={(key) => {
        const entry = byId.get(key);
        if (!entry?.isActive) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: entry.name }),
          body: t('setup.manage.makeInactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await save.mutateAsync({ id: entry.id, input: { name: entry.name, isActive: false } });
          },
        };
      }}
    />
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
    <ManageForm
      title={t(entry ? `setup.${table}.edit` : `setup.${table}.add`)}
      saveLabel={t(entry ? 'setup.manage.saveChanges' : `setup.${table}.add`)}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField control={control} name="name" label={t(`setup.${table}.name`)} />
      {entry ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
    </ManageForm>
  );
}
