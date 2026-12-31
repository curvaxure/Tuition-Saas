// Your team (platform owner only). No canvas board: built from the console
// pieces (table, side card) like Coupons. Invite, change role, turn off,
// all on this one screen.
import { UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { cleanText } from '@/lib/text';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Select, Text, TextField, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatMomentDate, PlanStateLabel, Row, Tile } from '@/features/billing/parts';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { PLATFORM_ROLES, type PlatformRole } from '@/services/api';
import * as api from '@/services/platformApi';
import type { StaffMember } from '@/services/platformApi';

import { ConsolePage, MainAndSide, Table } from './parts';
import { usePlatformMutation, useTeam } from './queries';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function TeamScreen() {
  const { t } = useTranslation();
  const team = useTeam();
  return (
    <ConsolePage title={t('platform.team.title')} subtitle={t('platform.team.subtitle')}>
      <QueryView pending={team.isPending} error={team.isError} onRetry={() => void team.refetch()}>
        {team.data ? (
          <MainAndSide main={<TeamTable team={team.data} />} side={<InviteForm />} />
        ) : null}
      </QueryView>
    </ConsolePage>
  );
}

function TeamTable({ team }: { team: StaffMember[] }) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.userId : null;
  const last = (m: StaffMember) =>
    m.last_sign_in_at ? formatMomentDate(m.last_sign_in_at) : t('platform.team.never');
  const name = (m: StaffMember) =>
    m.user_id === me ? `${m.full_name} (${t('platform.team.you')})` : m.full_name;

  return (
    <Tile gap={0} className="overflow-hidden">
      {phone ? (
        team.map((m, index) => (
          <Row
            key={m.user_id}
            first={index === 0}
            title={name(m)}
            subtitle={`${t(`platform.roles.${m.role}`)} · ${last(m)}`}
            right={<AccessButton member={m} self={m.user_id === me} />}
          />
        ))
      ) : (
        <Table
          columns={[
            { label: t('platform.team.colName') },
            { label: t('platform.team.colRole'), width: 220 },
            { label: t('platform.team.colLast'), width: 150 },
            { label: t('platform.team.colAccess'), width: 200, align: 'right' },
          ]}
          rows={team.map((m) => [
            <View key="n">
              <Text className="font-semibold">{name(m)}</Text>
              {m.email ? (
                <Text variant="small" tone="muted">
                  {m.email}
                </Text>
              ) : null}
            </View>,
            <RolePicker key="r" member={m} self={m.user_id === me} />,
            last(m),
            <AccessButton key="a" member={m} self={m.user_id === me} />,
          ])}
        />
      )}
    </Tile>
  );
}

function useSaveStaff(member: StaffMember) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = usePlatformMutation((change: Partial<Pick<StaffMember, 'role' | 'is_active'>>) =>
    api.saveStaff({
      user_id: member.user_id,
      full_name: member.full_name,
      role: change.role ?? member.role,
      is_active: change.is_active ?? member.is_active,
    }),
  );
  const run = (change: Partial<Pick<StaffMember, 'role' | 'is_active'>>) =>
    save.mutate(change, {
      onSuccess: () => toast.show(t('platform.team.saved')),
      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
    });
  return { run, pending: save.isPending };
}

function RolePicker({ member, self }: { member: StaffMember; self: boolean }) {
  const { t } = useTranslation();
  const { run, pending } = useSaveStaff(member);
  return (
    <Select
      label={t('platform.team.role')}
      options={PLATFORM_ROLES.map((role) => ({ value: role, label: t(`platform.roles.${role}`) }))}
      value={member.role}
      onChange={(role: PlatformRole) => run({ role })}
      disabled={pending || self}
    />
  );
}

function AccessButton({ member, self }: { member: StaffMember; self: boolean }) {
  const { t } = useTranslation();
  const { run, pending } = useSaveStaff(member);
  return (
    <View className="flex-row items-center gap-2">
      <PlanStateLabel
        state={member.is_active ? 'active' : 'closed'}
        label={t(member.is_active ? 'platform.team.active' : 'platform.team.off')}
      />
      {self ? null : (
        <Button
          size="sm"
          variant="outline"
          label={t(member.is_active ? 'platform.team.turnOff' : 'platform.team.turnOn')}
          loading={pending}
          onPress={() => run({ is_active: !member.is_active })}
        />
      )}
    </View>
  );
}

function InviteForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<PlatformRole>('support');
  const [tried, setTried] = useState(false);
  const invite = usePlatformMutation(() =>
    api.addStaff({ email: email.trim().toLowerCase(), full_name: cleanText(name), role }),
  );
  // An address the mail service refuses is shown on the email field.
  const refused = invite.error ? toAppError(invite.error).code === 'email_undeliverable' : false;
  const saveError = useSaveError(invite.error);
  const error = refused ? null : saveError;
  const ok = cleanText(name).length > 0 && EMAIL.test(email.trim());
  return (
    <Tile gap={3.5}>
      <Text accessibilityRole="header" className="font-bold text-card-title">
        {t('platform.team.add')}
      </Text>
      <TextField
        label={t('platform.team.name')}
        value={name}
        onChangeText={setName}
        error={tried && !cleanText(name) ? t('platform.team.nameRequired') : undefined}
      />
      <TextField
        label={t('platform.team.email')}
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (refused) invite.reset();
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={
          tried && !EMAIL.test(email.trim())
            ? t('platform.team.emailInvalid')
            : refused
              ? (saveError ?? undefined)
              : undefined
        }
      />
      <Select
        variant="field"
        label={t('platform.team.role')}
        options={PLATFORM_ROLES.map((value) => ({ value, label: t(`platform.roles.${value}`) }))}
        value={role}
        onChange={setRole}
      />
      <Text variant="small" tone="muted">
        {t(`platform.team.roleHelp.${role}`)}
      </Text>
      {error ? (
        <Text variant="small" tone="error">
          {error}
        </Text>
      ) : null}
      <View className="flex-row justify-end">
        <Button
          icon={UserPlus}
          label={t('platform.team.invite')}
          loading={invite.isPending}
          onPress={() => {
            setTried(true);
            if (!ok) return;
            invite.mutate(undefined, {
              onSuccess: () => {
                setName('');
                setEmail('');
                setTried(false);
                toast.show(t('platform.team.invited'));
              },
            });
          }}
        />
      </View>
    </Tile>
  );
}
