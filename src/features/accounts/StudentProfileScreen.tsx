import { router } from 'expo-router';
import {
  Building2,
  ChevronLeft,
  Ellipsis,
  KeyRound,
  Pencil,
  Phone,
  UserRound,
  UserX,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import {
  Button,
  Card,
  EmptyState,
  Heading,
  IconButton,
  ListItem,
  Menu,
  Text,
  useMenuAnchor,
} from '@/components/ui';
import { StudentFeesCard } from '@/features/fees/StudentFeesCard';
import { useCanHandleFees, useStudentFees } from '@/features/fees/queries';
import { OfficePage, PersonPhoto } from '@/features/office';
import { ParentLoginsCard } from '@/features/parent/ParentLoginsCard';
import { useWorkingBranch } from '@/features/setup/parts';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { StudentAccount } from '@/services/accountsApi';

import { PersonStatusLabel } from './AdminsScreen';
import { PersonActions } from './PersonActions';
import { useCanManage, useStudent } from './queries';
import { useAccountRights } from './rights';
import { StudentEditor } from './StudentEditor';

export { ParentFields, StudentFields } from './StudentEditor';

type Tab = 'overview' | 'fees' | 'logins';

/**
 * Student profile (canvas A-StudentProfile): the photo, name, admission
 * number and batch; Call parent and a menu (Edit details); chips for
 * Overview, Fees and Parent logins. Overview holds the figures, parent,
 * branch and details rows and the account actions. Editing happens in
 * place (A-EditStudent, W-A-EditStudent).
 */
export function StudentProfileScreen({ id, edit = false }: { id: string; edit?: boolean }) {
  const { t } = useTranslation();
  const student = useStudent(id);
  const rights = useAccountRights();
  const [editing, setEditing] = useState(edit && rights.manage);
  const [tab, setTab] = useState<Tab>('overview');
  const canFees = useCanHandleFees();

  return (
    <OfficePage narrow>
      <Button
        label={t('accounts.profile.back')}
        icon={ChevronLeft}
        variant="ghost"
        size="sm"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/staff/students'))}
      />
      <QueryView
        pending={student.isPending}
        error={student.isError}
        onRetry={() => void student.refetch()}
      >
        {student.data ? (
          <>
            <PersonHeader
              student={student.data}
              onEdit={rights.manage && !editing ? () => setEditing(true) : undefined}
              onTab={setTab}
            />
            {editing ? (
              <StudentEditor student={student.data} onDone={() => setEditing(false)} />
            ) : (
              <>
                <ChoiceChips
                  label={t('accounts.profile.sections')}
                  oneLine
                  options={[
                    { value: 'overview' as const, label: t('accounts.profile.tab.overview') },
                    ...(canFees
                      ? [{ value: 'fees' as const, label: t('accounts.profile.tab.fees') }]
                      : []),
                    { value: 'logins' as const, label: t('accounts.profile.tab.logins') },
                  ]}
                  value={tab}
                  onChange={setTab}
                />
                {tab === 'overview' ? (
                  <Overview student={student.data} manage={rights.manage} />
                ) : tab === 'fees' ? (
                  <StudentFeesCard studentId={student.data.id} fullName={student.data.fullName} />
                ) : (
                  <ParentLoginsCard
                    studentId={student.data.id}
                    parentName={student.data.parentName}
                    parentPhone={student.data.parentPhone}
                    parentEmail={student.data.parentEmail}
                    canManage={rights.manage}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <EmptyState icon={UserX} message={t('accounts.profile.notFound')} />
        )}
      </QueryView>
    </OfficePage>
  );
}

function PersonHeader({
  student,
  onEdit,
  onTab,
}: {
  student: StudentAccount;
  onEdit?: () => void;
  onTab: (tab: Tab) => void;
}) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState(false);
  const { ref, anchor, measure } = useMenuAnchor();
  const canFees = useCanHandleFees();
  const phone = student.parentPhone.replace(/\s/g, '');
  return (
    <>
      <View className="flex-row items-center gap-3.5">
        <PersonPhoto name={student.fullName} fileId={student.avatarFileId} size="lg" soft={false} />
        <View className="min-w-0 flex-1">
          <Heading variant="heading" className="text-title">
            {student.fullName}
          </Heading>
          <Text mono tone="muted" className="text-small">
            {student.admissionNo}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Text variant="small" tone="muted">
              {student.batch?.name ?? t('accounts.students.noBatch')}
            </Text>
            {student.status === 'active' ? null : <PersonStatusLabel status={student.status} />}
          </View>
        </View>
      </View>
      {phone || onEdit ? (
        <View className="flex-row items-center gap-2">
          {phone ? (
            <Button
              label={t('accounts.profile.callParent')}
              accessibilityLabel={t('accounts.profile.callParentA11y', {
                name: student.parentName,
                phone: student.parentPhone,
              })}
              icon={Phone}
              className="flex-1"
              onPress={() => void Linking.openURL(`tel:${phone}`)}
            />
          ) : null}
          {onEdit ? (
            <View ref={ref} collapsable={false}>
              <IconButton
                icon={Ellipsis}
                accessibilityLabel={t('accounts.profile.moreActions')}
                bordered
                onPress={() => {
                  measure();
                  setMenu(true);
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <Menu
        visible={menu}
        onClose={() => setMenu(false)}
        anchor={anchor}
        title={student.fullName}
        items={[
          ...(onEdit
            ? [{ key: 'edit', label: t('accounts.profile.edit'), icon: Pencil, onPress: onEdit }]
            : []),
          ...(canFees
            ? [
                {
                  key: 'fees',
                  label: t('accounts.profile.tab.fees'),
                  icon: Wallet,
                  onPress: () => onTab('fees'),
                },
              ]
            : []),
          {
            key: 'logins',
            label: t('accounts.profile.tab.logins'),
            icon: KeyRound,
            onPress: () => onTab('logins'),
          },
        ]}
      />
    </>
  );
}

/** A figure card (canvas: caption, a 24 extra bold number, caption). */
function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card padded={false} className="min-w-0 flex-1 gap-0.5 p-4">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text numeric numberOfLines={1} className="font-extrabold text-stat-sm">
        {value}
      </Text>
      {note ? (
        <Text variant="caption" tone="muted">
          {note}
        </Text>
      ) : null}
    </Card>
  );
}

function Overview({ student, manage }: { student: StudentAccount; manage: boolean }) {
  const { t } = useTranslation();
  const f = (key: string) => t(`accounts.studentFields.${key}` as never);
  const canFees = useCanHandleFees();
  const fees = useStudentFees(canFees ? student.id : null);
  const { branchId, branches } = useWorkingBranch();
  const branch = branches.find((b) => b.id === branchId)?.name;
  const totals = fees.data?.totals;
  const details: [string, string, boolean?][] = [
    [t('accounts.username.label'), student.username, true],
    [f('dateOfBirth'), student.dateOfBirth ? formatDate(student.dateOfBirth) : ''],
    [f('school'), student.schoolName],
    [f('studentPhone'), student.studentPhone],
    [f('address'), student.address],
  ];
  return (
    <>
      <View className="flex-row gap-3">
        <Figure label={f('admittedOn')} value={formatDate(student.admittedOn)} />
        {canFees ? (
          <Figure
            label={t('accounts.profile.feeBalance')}
            value={totals ? formatRupees(totals.outstandingPaise) : '–'}
            note={
              totals && totals.dueNowPaise > 0
                ? t('accounts.profile.dueNow', { amount: formatRupees(totals.dueNowPaise) })
                : undefined
            }
          />
        ) : null}
      </View>
      <Card padded={false}>
        <ListItem
          icon={UserRound}
          iconTone="n"
          title={t('accounts.profile.parent')}
          subtitle={
            [student.parentName, student.parentPhone].filter(Boolean).join(' · ') || f('notGiven')
          }
          subtitleLines={2}
        />
        {branch ? (
          <ListItem
            icon={Building2}
            iconTone="n"
            title={t('accounts.profile.branch')}
            subtitle={t('accounts.profile.branchLine', {
              branch,
              date: formatDate(student.admittedOn),
            })}
            divider
          />
        ) : null}
      </Card>
      <Card padded={false}>
        {details.map(([label, value, mono], index) => (
          <View
            key={label}
            className={
              index > 0 ? 'gap-0.5 border-t border-default px-4 py-3' : 'gap-0.5 px-4 py-3'
            }
          >
            <Text variant="small" tone="muted">
              {label}
            </Text>
            <Text tone={value ? 'primary' : 'muted'} mono={Boolean(mono && value)}>
              {value || f('notGiven')}
            </Text>
          </View>
        ))}
      </Card>
      {manage ? <Actions student={student} /> : null}
    </>
  );
}

function Actions({ student }: { student: StudentAccount }) {
  const canDelete = useCanManage(student.id, 'delete');
  return (
    <Card>
      <PersonActions person={student} canDelete={canDelete === true} />
    </Card>
  );
}
