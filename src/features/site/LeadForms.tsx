// Canvas W-Site-Demo and W-Site-Contact: the form card on the right.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Platform, TextInput, View } from 'react-native';

import { Button, ChipGroup, Text, TextField } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import {
  submitSiteLead,
  type CallTime,
  type CentreKind,
  type CentreSize,
  type ContactTopic,
  type SiteLead,
} from '@/services/siteApi';

import {
  contactSchema,
  demoSchema,
  splitReach,
  type ContactInput,
  type DemoInput,
  type LeadMessageKey,
} from './leadSchema';
import { IconTile, SiteCard } from './parts';
import { SITE_ROUTES } from './routes';

const KINDS: CentreKind[] = ['solo', 'institute'];
const SIZES: CentreSize[] = ['up_to_50', 'up_to_300', 'up_to_1000', 'more'];
const TIMES: CallTime[] = ['morning', 'afternoon', 'evening'];
const TOPICS: ContactTopic[] = ['plans', 'moving_data', 'account', 'other'];

/** Bots fill every field; people never see this one (web only). */
function HiddenField<T extends FieldValues>({
  control,
  name,
}: {
  control: Control<T>;
  name: FieldPath<T>;
}) {
  const { t } = useTranslation();
  if (Platform.OS !== 'web') return null;
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}
    >
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <TextInput
            accessibilityLabel={t('site.form.hidden')}
            autoComplete="off"
            value={String(field.value ?? '')}
            onChangeText={field.onChange}
          />
        )}
      />
    </View>
  );
}

function Done({ title, text, home }: { title: string; text: string; home?: boolean }) {
  const { t } = useTranslation();
  return (
    <View className="gap-3" accessibilityLiveRegion="polite">
      <IconTile icon={Check} tone="g" />
      <Text className="font-bold text-plan">{title}</Text>
      <Text tone="secondary" className="text-site-body">
        {text}
      </Text>
      {home ? (
        <Link href={SITE_ROUTES.home} asChild>
          <Button label={t('site.demo.backHome')} variant="outline" />
        </Link>
      ) : null}
    </View>
  );
}

export function DemoForm() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<CentreKind>('institute');
  const [size, setSize] = useState<CentreSize>('up_to_300');
  const [time, setTime] = useState<CallTime>('morning');
  const send = useMutation({ mutationFn: (lead: SiteLead) => submitSiteLead(lead) });
  const { control, handleSubmit, formState } = useForm<DemoInput>({
    resolver: zodResolver(demoSchema),
    defaultValues: { name: '', phone: '', centreName: '', website: '' },
  });
  const err = (key: string | undefined) => (key ? t(key as LeadMessageKey) : undefined);

  const onSubmit = handleSubmit((values) =>
    send.mutate({
      kind: 'demo',
      name: values.name.trim(),
      phone: values.phone.trim(),
      centreName: values.centreName.trim() || undefined,
      centreKind: kind,
      size,
      bestTime: time,
      website: values.website,
    }),
  );

  return (
    <SiteCard padded="large" className="gap-4">
      {send.isSuccess ? (
        <Done title={t('site.demo.doneTitle')} text={t(`site.demo.doneText_${time}`)} home />
      ) : (
        <>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextField
                label={t('site.demo.name')}
                autoComplete="name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={err(formState.errors.name?.message)}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <TextField
                label={t('site.demo.phone')}
                placeholder={t('site.demo.phonePlaceholder')}
                keyboardType="phone-pad"
                autoComplete="tel"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={err(formState.errors.phone?.message)}
              />
            )}
          />
          <Controller
            control={control}
            name="centreName"
            render={({ field }) => (
              <TextField
                label={t('site.demo.centre')}
                autoComplete="organization"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <ChipGroup
            label={t('site.demo.kind')}
            options={KINDS.map((k) => ({ value: k, label: t(`site.kinds.${k}`) }))}
            value={kind}
            onChange={setKind}
          />
          <ChipGroup
            label={t('site.demo.size')}
            options={SIZES.map((k) => ({ value: k, label: t(`site.sizes.${k}`) }))}
            value={size}
            onChange={setSize}
          />
          <ChipGroup
            label={t('site.demo.time')}
            options={TIMES.map((k) => ({ value: k, label: t(`site.demo.times.${k}`) }))}
            value={time}
            onChange={setTime}
          />
          <HiddenField control={control} name="website" />
          {send.error ? (
            <Text tone="error" accessibilityRole="alert">
              {t(toAppError(send.error).messageKey)}
            </Text>
          ) : null}
          <Button
            label={t('site.demo.send')}
            size="lg"
            fullWidth
            loading={send.isPending}
            onPress={() => void onSubmit()}
          />
          <Text variant="small" tone="muted">
            {t('site.demo.callNote')}
          </Text>
        </>
      )}
    </SiteCard>
  );
}

export function ContactForm() {
  const { t } = useTranslation();
  const [topic, setTopic] = useState<ContactTopic>('plans');
  const send = useMutation({ mutationFn: (lead: SiteLead) => submitSiteLead(lead) });
  const { control, handleSubmit, formState } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', reach: '', message: '', website: '' },
  });
  const err = (key: string | undefined) => (key ? t(key as LeadMessageKey) : undefined);

  const onSubmit = handleSubmit((values) =>
    send.mutate({
      kind: 'contact',
      name: values.name.trim(),
      ...splitReach(values.reach),
      topic,
      message: values.message.trim(),
      website: values.website,
    }),
  );

  return (
    <SiteCard padded="large" className="gap-4">
      {send.isSuccess ? (
        <Done title={t('site.contact.doneTitle')} text={t('site.contact.doneText')} />
      ) : (
        <>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextField
                label={t('site.contact.name')}
                autoComplete="name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={err(formState.errors.name?.message)}
              />
            )}
          />
          <Controller
            control={control}
            name="reach"
            render={({ field }) => (
              <TextField
                label={t('site.contact.reach')}
                autoComplete="email"
                autoCapitalize="none"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={err(formState.errors.reach?.message)}
              />
            )}
          />
          <ChipGroup
            label={t('site.contact.topic')}
            options={TOPICS.map((k) => ({ value: k, label: t(`site.contact.topics.${k}`) }))}
            value={topic}
            onChange={setTopic}
          />
          <Controller
            control={control}
            name="message"
            render={({ field }) => (
              <TextField
                label={t('site.contact.message')}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={err(formState.errors.message?.message)}
              />
            )}
          />
          <HiddenField control={control} name="website" />
          {send.error ? (
            <Text tone="error" accessibilityRole="alert">
              {t(toAppError(send.error).messageKey)}
            </Text>
          ) : null}
          <Button
            label={t('site.contact.send')}
            size="lg"
            fullWidth
            loading={send.isPending}
            onPress={() => void onSubmit()}
          />
        </>
      )}
    </SiteCard>
  );
}
