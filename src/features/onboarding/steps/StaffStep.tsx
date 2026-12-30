// Wizard step 6 (canvas Onboard st5): add teachers and admins. There is no
// SMS yet, so each new login is emailed when an email is given and shown once
// here to share (create-account, Unit 10).
import * as Clipboard from 'expo-clipboard';
import { Copy, Plus, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { cleanText } from '@/lib/text';
import { Button, ChipGroup, Icon, Text, TextField, useToast } from '@/components/ui';
import type { CreatedAccount } from '@/services/accountsApi';
import { useCreateStaff, useUsernameAvailable } from '@/features/accounts/queries';
import { legacySwitches, presetLevels } from '@/lib/staffLevels';
import { isValidUsername, normaliseUsername } from '@/lib/username';
import { toAppError } from '@/lib/errors';
import { markOnboardingStep, type CentreSetup } from '@/services/onboardingApi';

import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

type Role = 'teacher' | 'admin';
const PHONE = /^\+?[0-9 ]{10,20}$/;

/** "Asha Patil" → "asha.patil" (letters and digits only, 30 at most). */
export function suggestUsername(fullName: string): string {
  const parts = fullName
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);
  const name = parts.slice(0, 2).join('.').slice(0, 30);
  return name.length >= 3 ? name : '';
}

interface Added {
  name: string;
  role: Role;
  account: CreatedAccount;
}

export function StaffStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const toast = useToast();
  const create = useCreateStaff();
  const mark = useSaveStep(() => markOnboardingStep('staff'));
  const [added, setAdded] = useState<Added[]>([]);
  const [open, setOpen] = useState(true);
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('teacher');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownUsername = usernameTouched ? username : suggestUsername(name);
  const available = useUsernameAvailable(shownUsername);
  const branchId = setup.firstBranchId;

  const problems = {
    name: !cleanText(name) ? t('onboarding.staff.nameRequired') : undefined,
    username: !isValidUsername(shownUsername)
      ? t('onboarding.staff.usernameInvalid')
      : available.data === false
        ? t('onboarding.staff.usernameTaken')
        : undefined,
    phone:
      phone.trim() && !PHONE.test(phone.trim()) ? t('onboarding.staff.phoneInvalid') : undefined,
  };

  useStepSave(async () => {
    if (added.length > 0) await mark.mutateAsync(undefined);
    return true;
  });

  const reset = () => {
    setName('');
    setPhone('');
    setEmail('');
    setUsername('');
    setUsernameTouched(false);
    setTried(false);
    setError(null);
  };

  const onCreate = async () => {
    if (!branchId) return;
    if (problems.name || problems.username || problems.phone) {
      setTried(true);
      return;
    }
    setError(null);
    const contact = { contact_phone: phone.trim(), contact_email: email.trim() };
    try {
      // Office staff added in the wizard start as branch managers (full
      // control of their branch, roles doc "Office staff presets").
      const managerLevels = presetLevels('branchManager');
      const { account } = await create.mutateAsync({
        info: { dateOfBirth: '', address: '' },
        levels: role === 'admin' ? managerLevels : undefined,
        account:
          role === 'teacher'
            ? {
                role,
                username: normaliseUsername(shownUsername),
                full_name: cleanText(name),
                branch_ids: [branchId],
                pay_model: 'fixed_monthly',
                rate_paise: 0,
                subject_ids: [],
                ...contact,
              }
            : {
                role,
                username: normaliseUsername(shownUsername),
                full_name: cleanText(name),
                branch_id: branchId,
                permissions: legacySwitches(managerLevels),
                ...contact,
              },
      });
      setAdded((list) => [...list, { name: cleanText(name), role, account }]);
      reset();
      setOpen(false);
    } catch (e) {
      setError(t(toAppError(e).messageKey));
    }
  };

  if (!branchId) return <Text tone="muted">{t('onboarding.staff.noBranch')}</Text>;

  return (
    <View className="gap-3">
      <Text tone="muted" className="text-body">
        {t('onboarding.staff.intro')}
      </Text>
      {added.length > 0 ? (
        <View className="overflow-hidden rounded-card border border-default bg-surface">
          {added.map((person, i) => (
            <View
              key={person.account.user_id}
              className={i > 0 ? 'gap-2 border-t border-default p-4' : 'gap-2 p-4'}
            >
              <View className="flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-accent-soft">
                  <Icon icon={UserRound} size={16} tone="accent" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="font-semibold">
                    {person.name}
                  </Text>
                  <Text variant="small" tone="muted">
                    {t('onboarding.staff.added', {
                      role: t(`onboarding.staff.${person.role}`),
                      username: person.account.username,
                    })}
                  </Text>
                </View>
              </View>
              <View className="gap-1 rounded-lg bg-accent-soft p-3">
                <Text className="font-bold text-label">
                  {t('onboarding.staff.credentials', { name: person.name })}
                </Text>
                <Text mono>
                  {t('onboarding.staff.copyText', {
                    username: person.account.username,
                    password: person.account.temporary_password,
                  })}
                </Text>
                <Text variant="small" tone="secondary">
                  {t('onboarding.staff.credentialsHint')}
                  {person.account.emailed_to
                    ? ` ${t('onboarding.staff.emailed', { email: person.account.emailed_to })}`
                    : ''}
                </Text>
                <Button
                  label={t('onboarding.staff.copy')}
                  icon={Copy}
                  size="sm"
                  variant="outline"
                  onPress={() =>
                    void Clipboard.setStringAsync(
                      t('onboarding.staff.copyText', {
                        username: person.account.username,
                        password: person.account.temporary_password,
                      }),
                    ).then(() => toast.show(t('onboarding.staff.copied')))
                  }
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {open ? (
        <View className="gap-3 rounded-card border border-default bg-surface p-4">
          <TextField
            label={t('onboarding.staff.name')}
            autoComplete="name"
            value={name}
            onChangeText={setName}
            error={tried ? problems.name : undefined}
          />
          <ChipGroup
            label={t('onboarding.staff.role')}
            options={[
              { value: 'teacher' as const, label: t('onboarding.staff.teacher') },
              { value: 'admin' as const, label: t('onboarding.staff.admin') },
            ]}
            value={role}
            onChange={setRole}
          />
          <TextField
            label={t('onboarding.staff.phone')}
            keyboardType="phone-pad"
            autoComplete="tel"
            value={phone}
            onChangeText={setPhone}
            error={tried ? problems.phone : undefined}
          />
          <TextField
            label={t('onboarding.staff.email')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <TextField
            label={t('onboarding.staff.username')}
            hint={t('onboarding.staff.usernameHint')}
            autoCapitalize="none"
            autoCorrect={false}
            value={shownUsername}
            onChangeText={(v) => {
              setUsernameTouched(true);
              setUsername(v);
            }}
            error={tried || available.data === false ? problems.username : undefined}
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row justify-end gap-2">
            {added.length > 0 ? (
              <Button
                label={t('onboarding.staff.cancel')}
                variant="ghost"
                onPress={() => {
                  reset();
                  setOpen(false);
                }}
              />
            ) : null}
            <Button
              label={t('onboarding.staff.create')}
              loading={create.isPending}
              onPress={() => void onCreate()}
            />
          </View>
        </View>
      ) : (
        <Button
          label={t('onboarding.staff.add')}
          icon={Plus}
          variant="outline"
          fullWidth
          onPress={() => setOpen(true)}
        />
      )}
    </View>
  );
}
