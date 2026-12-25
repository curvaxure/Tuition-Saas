import { zodResolver } from '@hookform/resolvers/zod';
import { Link2, Unlink, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EditorCard, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  RadioGroup,
  SearchField,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { TemporaryPasswordCard } from '@/features/accounts/TemporaryPasswordCard';
import { FormUsernameField } from '@/features/accounts/UsernameField';
import { toAppError } from '@/lib/errors';
import {
  RELATIONS,
  type CreatedParentLogin,
  type LinkedParent,
  type Relation,
} from '@/services/parentApi';

import {
  useCreateParentLogin,
  useFindParents,
  useLinkParent,
  useStudentParents,
  useUnlinkParent,
} from './queries';
import { parentLoginSchema, type ParentLoginForm } from './schema';

type Mode = 'list' | 'create' | 'link';

/**
 * Parent logins on the student's profile (M3): who can sign in as this
 * student's parent, a new login for a parent, or a link to a parent who
 * already has one (a brother or sister). Add, view and remove live here,
 * on the student's own page (owner's rule, Dec 19).
 */
export function ParentLoginsCard({
  studentId,
  parentName,
  parentPhone,
  parentEmail,
  canManage,
}: {
  studentId: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const parents = useStudentParents(studentId);
  const [mode, setMode] = useState<Mode>('list');
  const [created, setCreated] = useState<CreatedParentLogin | null>(null);
  const [createdName, setCreatedName] = useState('');

  if (created) {
    return (
      <TemporaryPasswordCard
        name={createdName}
        username={created.username}
        password={created.temporaryPassword}
        emailedTo={created.emailedTo}
        onDone={() => setCreated(null)}
      />
    );
  }
  if (mode === 'create') {
    return (
      <CreateForm
        studentId={studentId}
        defaults={{ fullName: parentName, contactPhone: parentPhone, contactEmail: parentEmail }}
        onCancel={() => setMode('list')}
        onCreated={(login, name) => {
          setCreated(login);
          setCreatedName(name);
          setMode('list');
        }}
      />
    );
  }
  if (mode === 'link') return <LinkForm studentId={studentId} onDone={() => setMode('list')} />;

  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('parent.office.title')}</Text>
      <Text variant="small" tone="secondary">
        {t('parent.office.intro')}
      </Text>
      <QueryView
        pending={parents.isPending}
        error={parents.isError}
        onRetry={() => void parents.refetch()}
      >
        {(parents.data ?? []).length === 0 ? (
          <Text tone="muted">{t('parent.office.none')}</Text>
        ) : (
          <View className="gap-3">
            {(parents.data ?? []).map((parent) => (
              <ParentLine
                key={parent.parentId}
                parent={parent}
                studentId={studentId}
                canManage={canManage}
              />
            ))}
          </View>
        )}
      </QueryView>
      {canManage ? (
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('parent.office.create')}
            icon={UserPlus}
            variant="secondary"
            onPress={() => setMode('create')}
          />
          <Button
            label={t('parent.office.link')}
            icon={Link2}
            variant="outline"
            onPress={() => setMode('link')}
          />
        </View>
      ) : null}
    </Card>
  );
}

function ParentLine({
  parent,
  studentId,
  canManage,
}: {
  parent: LinkedParent;
  studentId: string;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const unlink = useUnlinkParent(studentId);
  const [confirm, setConfirm] = useState(false);
  return (
    <View className="gap-2 rounded-md border border-default p-3">
      <View className="flex-row flex-wrap items-center gap-2">
        <Text variant="bodyStrong" className="flex-1">
          {parent.fullName}
        </Text>
        <Text variant="small" tone="secondary">
          {t(`consent.relations.${parent.relation}`)}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
        <Text variant="small" className="font-mono" tone="secondary">
          {parent.username}
        </Text>
        {parent.contactPhone ? (
          <Text variant="small" tone="secondary">
            {parent.contactPhone}
          </Text>
        ) : null}
        {parent.children > 1 ? (
          <Text variant="small" tone="secondary">
            {t('parent.office.children', { count: parent.children })}
          </Text>
        ) : null}
        {parent.mustChangePassword ? (
          <StatusLabel status="notYet" label={t('parent.office.notSignedIn')} />
        ) : (
          <StatusLabel status="approved" label={t('parent.office.active')} />
        )}
      </View>
      {canManage ? (
        confirm ? (
          <View className="gap-2">
            <Text variant="small">
              {t('parent.office.unlinkConfirm', { name: parent.fullName })}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('parent.office.unlink')}
                icon={Unlink}
                variant="danger"
                loading={unlink.isPending}
                onPress={() =>
                  unlink.mutate(parent.parentId, {
                    onSuccess: () => toast.show(t('parent.office.unlinked'), 'success'),
                    onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                  })
                }
              />
              <Button
                label={t('common.cancel')}
                variant="ghost"
                onPress={() => setConfirm(false)}
              />
            </View>
          </View>
        ) : (
          <View className="flex-row">
            <Button
              label={t('parent.office.unlink')}
              icon={Unlink}
              variant="ghost"
              onPress={() => setConfirm(true)}
            />
          </View>
        )
      ) : null}
    </View>
  );
}

function RelationField({
  value,
  onChange,
  error,
}: {
  value: Relation | undefined;
  onChange: (v: Relation) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <RadioGroup
      label={t('consent.relation')}
      value={value}
      onChange={onChange}
      error={error}
      options={RELATIONS.map((r) => ({ value: r, label: t(`consent.relations.${r}`) }))}
    />
  );
}

function CreateForm({
  studentId,
  defaults,
  onCancel,
  onCreated,
}: {
  studentId: string;
  defaults: { fullName: string; contactPhone: string; contactEmail: string };
  onCancel: () => void;
  onCreated: (login: CreatedParentLogin, name: string) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateParentLogin();
  const error = useSaveError(create.error);
  const { control, handleSubmit } = useForm<ParentLoginForm>({
    resolver: zodResolver(parentLoginSchema),
    defaultValues: { ...defaults, username: '', relation: 'mother' },
  });
  const onSave = handleSubmit((values) =>
    create.mutate(
      { studentId, ...values },
      { onSuccess: (login) => onCreated(login, values.fullName) },
    ),
  );
  return (
    <EditorCard
      title={t('parent.office.create')}
      onSave={() => void onSave()}
      onCancel={onCancel}
      saving={create.isPending}
      errorMessage={error}
      saveLabel={t('parent.office.createSave')}
      saveIcon={UserPlus}
    >
      <FormTextField control={control} name="fullName" label={t('parent.office.name')} />
      <Controller
        control={control}
        name="relation"
        render={({ field, fieldState }) => (
          <RelationField
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message ? t(fieldState.error.message as never) : undefined}
          />
        )}
      />
      <FormUsernameField control={control} name="username" />
      <FormTextField
        control={control}
        name="contactPhone"
        label={t('parent.office.phone')}
        keyboardType="phone-pad"
      />
      <FormTextField
        control={control}
        name="contactEmail"
        label={t('parent.office.email')}
        hint={t('parent.office.emailHint')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
    </EditorCard>
  );
}

function LinkForm({ studentId, onDone }: { studentId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [relation, setRelation] = useState<Relation>('mother');
  const found = useFindParents(query);
  const link = useLinkParent(studentId);
  const error = useSaveError(link.error);
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('parent.office.link')}</Text>
      <Text variant="small" tone="secondary">
        {t('parent.office.linkHelp')}
      </Text>
      <SearchField
        label={t('parent.office.search')}
        clearLabel={t('common.clearSearch')}
        value={query}
        onChangeText={setQuery}
      />
      <RelationField value={relation} onChange={setRelation} />
      {query.trim().length >= 3 ? (
        <QueryView
          pending={found.isPending}
          error={found.isError}
          onRetry={() => void found.refetch()}
        >
          {(found.data ?? []).length === 0 ? (
            <Text tone="muted">{t('parent.office.noneFound')}</Text>
          ) : (
            <View className="gap-2">
              {(found.data ?? []).map((p) => (
                <View
                  key={p.parentId}
                  className="flex-row flex-wrap items-center gap-3 rounded-md border border-default p-3"
                >
                  <View className="min-w-0 flex-1">
                    <Text variant="bodyStrong">{p.fullName}</Text>
                    <Text variant="small" tone="secondary">
                      {[p.username, p.contactPhone, p.children].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Button
                    label={t('parent.office.linkThis')}
                    icon={Link2}
                    variant="secondary"
                    loading={link.isPending}
                    onPress={() =>
                      link.mutate(
                        { parentId: p.parentId, relation },
                        {
                          onSuccess: () => {
                            toast.show(t('parent.office.linked', { name: p.fullName }), 'success');
                            onDone();
                          },
                        },
                      )
                    }
                  />
                </View>
              ))}
            </View>
          )}
        </QueryView>
      ) : null}
      {error ? (
        <Text variant="small" tone="error">
          {error}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button label={t('common.cancel')} variant="ghost" onPress={onDone} />
      </View>
    </Card>
  );
}
