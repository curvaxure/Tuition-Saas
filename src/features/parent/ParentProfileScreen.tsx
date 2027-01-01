import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Text } from '@/components/ui';
import { Field, Group, IdentityCard } from '@/features/profile/ProfileScreen';
import { useMyDetails } from '@/features/profile/queries';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { Body, TopHeader } from './parts';
import { useMyChildren } from './queries';

/**
 * A parent's "My profile" (R3L-11): photo and name, the phone and email the
 * centre has for them, and their children. No staff rows (work, branch,
 * joined on): a parent does not work at the centre.
 */
export function ParentProfileScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const details = useMyDetails();
  const children = useMyChildren();
  const me = details.data;
  return (
    <View className="flex-1 bg-base">
      <TopHeader title={t('profile.title')} back="/parent/me" bell={false} />
      <Body wide={wide}>
        <QueryView
          pending={details.isPending}
          error={details.isError}
          onRetry={() => void details.refetch()}
        >
          {me ? (
            <View className={wide ? 'w-full flex-row items-start gap-6' : 'w-full gap-4'}>
              <View className={wide ? 'w-72' : 'w-full'}>
                <IdentityCard me={me} />
              </View>
              <View className={wide ? 'min-w-0 flex-1 gap-4' : 'w-full gap-4'}>
                <Group title={t('profile.groups.contact')}>
                  <Field
                    label={t('profile.fields.phone')}
                    value={me.contactPhone ?? me.parentPhone}
                  />
                  <Field
                    label={t('profile.fields.email')}
                    value={me.contactEmail ?? me.parentEmail}
                  />
                </Group>
                <Group title={t('profile.groups.children')}>
                  {(children.data ?? []).map((child) => (
                    <View key={child.studentId} className="w-full gap-0.5 py-2">
                      <Text variant="bodyStrong">{child.fullName}</Text>
                      <Text variant="small" tone="muted">
                        {[
                          t(`consent.relations.${child.relation}`),
                          child.batchName ?? child.className,
                          child.branchName,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                  ))}
                </Group>
                <Text variant="small" tone="muted">
                  {t('profile.changeParent')}
                </Text>
              </View>
            </View>
          ) : null}
        </QueryView>
      </Body>
    </View>
  );
}
