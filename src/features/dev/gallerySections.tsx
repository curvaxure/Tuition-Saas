import { useTranslation } from 'react-i18next';
import { Bell, CalendarCheck, Check, FileText, Megaphone, Plus, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  IconTile,
  ListItem,
  PasswordField,
  Segmented,
  Skeleton,
  SkeletonList,
  STATUS_STYLES,
  StatusLabel,
  Text,
  TextField,
  useToast,
  type Status,
} from '@/components/ui';

import { GallerySection } from './GallerySection';

const noop = () => undefined;

export function TextSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  return (
    <GallerySection title={t('text')}>
      <Text variant="display" numeric>
        {t('sampleDisplay')}
      </Text>
      <Text variant="title">{t('sampleTitle')}</Text>
      <Text variant="heading">{t('sampleHeading')}</Text>
      <Text variant="eyebrow" tone="muted">
        {t('sampleCaption')}
      </Text>
      <Text variant="label" tone="secondary">
        {t('sampleSmall')}
      </Text>
      <Text>{t('sampleBody')}</Text>
      <Text variant="bodyStrong">{t('sampleBody')}</Text>
      <Text variant="small" tone="muted">
        {t('sampleSmall')}
      </Text>
      <Text variant="caption" tone="muted">
        {t('sampleCaption')}
      </Text>
      <Text mono>{t('sampleMono')}</Text>
    </GallerySection>
  );
}

export function ButtonSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  return (
    <GallerySection title={t('buttons')}>
      <Button label={t('markAttendance')} icon={CalendarCheck} onPress={noop} />
      <Button label={t('recordPayment')} icon={Wallet} size="lg" fullWidth onPress={noop} />
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('cancel')} variant="outline" onPress={noop} />
        <Button label={t('addNote')} variant="ghost" icon={Plus} onPress={noop} />
        <Button label={t('remove')} variant="danger" onPress={noop} />
        <Button label={t('markAttendance')} variant="secondary" size="sm" onPress={noop} />
        <Button label={t('saving')} variant="ink" icon={Check} onPress={noop} />
      </View>
      <View className="flex-row flex-wrap gap-2">
        {(['y', 'b', 'p', 'g', 'r', 'a', 'n'] as const).map((tone) => (
          <IconTile key={tone} icon={Megaphone} tone={tone} />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('saving')} loading onPress={noop} />
        <Button label={t('markAttendance')} disabled onPress={noop} />
      </View>
      <View className="flex-row items-center gap-2">
        <IconButton icon={Bell} accessibilityLabel={t('notifications')} bordered onPress={noop} />
        <Badge count={3} />
        <Badge count={120} />
      </View>
    </GallerySection>
  );
}

export function FieldSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  return (
    <GallerySection title={t('fields')}>
      <TextField
        label={t('username')}
        hint={t('usernameHint')}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        placeholder={t('usernameHint')}
      />
      <PasswordField label={t('password')} value={password} onChangeText={setPassword} />
      <TextField label={t('phone')} error={t('phoneError')} keyboardType="phone-pad" />
      <TextField label={t('phone')} disabled />
    </GallerySection>
  );
}

export function CardSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  return (
    <GallerySection title={t('cardsAndLists')}>
      <Card>
        <Text variant="bodyStrong">{t('cardTitle')}</Text>
        <Text variant="small" tone="muted">
          {t('cardBody')}
        </Text>
        <StatusLabel status="present" />
      </Card>
      <Card padded={false}>
        <ListItem title={t('listTitle')} subtitle={t('listSubtitle')} onPress={noop} />
        <ListItem
          title={t('listTitle')}
          subtitle={t('listSubtitle')}
          icon={FileText}
          right={<StatusLabel status="paid" />}
        />
      </Card>
    </GallerySection>
  );
}

export function StatusSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  const all = Object.keys(STATUS_STYLES) as Status[];
  return (
    <GallerySection title={t('statuses')}>
      <View className="flex-row flex-wrap gap-4">
        {all.map((status) => (
          <StatusLabel key={status} status={status} />
        ))}
      </View>
    </GallerySection>
  );
}

export function FeedbackSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  const toast = useToast();
  return (
    <GallerySection title={t('feedback')}>
      <Banner tone="offline" message={t('offline')} />
      <Banner tone="info" message={t('info')} />
      <Banner tone="warning" message={t('warning')} />
      <Card>
        <EmptyState
          icon={FileText}
          message={t('empty')}
          actionLabel={t('addNote')}
          onAction={noop}
        />
      </Card>
      <Card>
        <ErrorState onRetry={noop} />
      </Card>
      <Card>
        <ErrorState kind="notAllowed" />
      </Card>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('showToast')}
          variant="secondary"
          onPress={() => toast.show(t('toastSaved'), 'success')}
        />
        <Button
          label={t('showErrorToast')}
          variant="secondary"
          onPress={() => toast.show(t('toastFailed'), 'error')}
        />
      </View>
    </GallerySection>
  );
}

export function LoadingSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  return (
    <GallerySection title={t('loading')}>
      <Card>
        <Skeleton className="h-5 w-1/2" />
        <Skeleton />
        <Skeleton className="w-3/4" />
      </Card>
      <SkeletonList />
      <SegmentedSample />
    </GallerySection>
  );
}

function SegmentedSample() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  const [value, setValue] = useState<'a' | 'b'>('a');
  return (
    <Segmented
      label={t('loading')}
      options={[
        { value: 'a', label: t('cancel') },
        { value: 'b', label: t('saving') },
      ]}
      value={value}
      onChange={setValue}
    />
  );
}
