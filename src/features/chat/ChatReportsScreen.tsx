import type { TFunction } from 'i18next';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ChevronRight,
  CircleCheck,
  MessageSquareWarning,
  RotateCcw,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, StatusLabel, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { matchesText } from '@/lib/search';
import type { ChatReport, ChatReportStatus, ReportedMessage } from '@/services/chatApi';
import { useTheme } from '@/theme/ThemeProvider';

import { ChatAvatar, RoleTag } from './ChatAvatar';
import { messageSummary, timeLabel } from './format';
import { useChatReport, useChatReports, useSetReportClosed } from './queries';

const REPORTS_HREF = '/staff/chat-reports';

function useCanReview(): boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return false;
  const role = state.user.profile.role;
  return role === 'super_admin' || role === 'admin';
}

/** Who reported which chat, in one line. */
function reportTitle(row: ChatReport, t: TFunction): string {
  return row.conversationKind === 'group'
    ? t('chatReports.reportedGroup', { name: row.reporterName, group: row.conversationName ?? '' })
    : t('chatReports.reportedChat', {
        name: row.reporterName,
        other: row.reportedName ?? t('chatReports.someone'),
      });
}

/**
 * Centre head and office staff: chats people reported (the roles doc's
 * safeguarding rule). Office staff see reports from their branches.
 */
export function ChatReportsScreen() {
  const { t } = useTranslation();
  const canReview = useCanReview();
  const [status, setStatus] = useState<ChatReportStatus>('open');
  const [query, setQuery] = useState('');
  const list = useChatReports(status, canReview);
  const all = canReview ? (list.data ?? []) : [];
  const rows = all.filter((row) =>
    matchesText(query, [
      row.reporterName,
      row.reportedName,
      row.conversationName,
      ...row.messages.map((m) => m.body),
    ]),
  );

  return (
    <PageBody>
      <SectionHeader title={t('chatReports.title')} pageTitle />
      {!canReview ? (
        <Text tone="secondary">{t('chatReports.staffOnly')}</Text>
      ) : (
        <>
          <Text tone="secondary">{t('chatReports.intro')}</Text>
          <ListSearch
            value={query}
            onChangeText={setQuery}
            hint={t('chatReports.searchHint')}
            filter={
              <FilterButton
                title={t('chatReports.show')}
                options={[
                  { value: 'open' as const, label: t('chatReports.open') },
                  { value: 'closed' as const, label: t('chatReports.closed') },
                ]}
                value={status}
                onChange={setStatus}
              />
            }
          />
          <QueryView
            pending={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon={CircleCheck}
                message={
                  all.length
                    ? t('common.noMatch')
                    : status === 'open'
                      ? t('chatReports.noneOpen')
                      : t('chatReports.noneClosed')
                }
              />
            ) : (
              <View className="gap-3">
                {rows.map((row) => (
                  <ReportRow key={row.id} row={row} />
                ))}
              </View>
            )}
          </QueryView>
        </>
      )}
    </PageBody>
  );
}

function ReportRow({ row }: { row: ChatReport }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const last = row.messages[row.messages.length - 1];
  const title = reportTitle(row, t);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => router.push(`${REPORTS_HREF}/${row.id}`)}
    >
      <Card className="w-full max-w-reading flex-row items-center gap-3">
        <ChatAvatar
          name={row.conversationKind === 'group' ? (row.conversationName ?? '') : row.reporterName}
          role={row.reporterRole}
          group={row.conversationKind === 'group'}
        />
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="bodyStrong" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="small" tone="secondary" numberOfLines={1}>
            {last ? messageSummary(toSummary(last), t) : t('chatReports.noMessages')}
          </Text>
          <Text variant="small" tone="muted">
            {formatMoment(row.createdAt)}
          </Text>
        </View>
        {row.status === 'open' ? (
          <StatusLabel status="pending" label={t('chatReports.open')} />
        ) : (
          <StatusLabel status="approved" label={t('chatReports.closed')} />
        )}
        <ChevronRight size={18} color={colors['--text-muted']} aria-hidden />
      </Card>
    </Pressable>
  );
}

function toSummary(m: ReportedMessage) {
  return { kind: m.kind, body: m.body, fileName: m.file, linkUrl: m.link };
}

/** One report: who reported which chat, and the copy of its last messages. */
export function ChatReportScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const canReview = useCanReview();
  const report = useChatReport(id, canReview);
  const setClosed = useSetReportClosed();
  const row = report.data;

  return (
    <PageBody>
      <View className="gap-3">
        <Button
          label={t('chatReports.back')}
          icon={ArrowLeft}
          variant="ghost"
          align="start"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(REPORTS_HREF))}
        />
        {!canReview ? (
          <Text tone="secondary">{t('chatReports.staffOnly')}</Text>
        ) : (
          <QueryView
            pending={report.isPending}
            error={report.isError}
            onRetry={() => void report.refetch()}
          >
            {!row ? (
              <EmptyState icon={MessageSquareWarning} message={t('chatReports.notFound')} />
            ) : (
              <View className="w-full max-w-reading gap-4">
                <Card className="gap-3">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="bodyStrong" className="min-w-0 flex-1">
                      {reportTitle(row, t)}
                    </Text>
                    {row.status === 'open' ? (
                      <StatusLabel status="pending" label={t('chatReports.open')} />
                    ) : (
                      <StatusLabel status="approved" label={t('chatReports.closed')} />
                    )}
                  </View>
                  <Fact label={t('chatReports.reporter')}>
                    <Text>{row.reporterName}</Text>
                    <RoleTag
                      role={row.reporterRole}
                      label={row.reporterRole ? t(`chat.roles.${row.reporterRole}`) : ''}
                    />
                  </Fact>
                  {row.conversationKind === 'group' ? (
                    <Fact label={t('chatReports.group')}>
                      <Text>{row.conversationName}</Text>
                    </Fact>
                  ) : (
                    <Fact label={t('chatReports.with')}>
                      <Text>{row.reportedName ?? t('chatReports.someone')}</Text>
                      <RoleTag
                        role={row.reportedRole}
                        label={row.reportedRole ? t(`chat.roles.${row.reportedRole}`) : ''}
                      />
                    </Fact>
                  )}
                  <Fact label={t('chatReports.when')}>
                    <Text>{formatMoment(row.createdAt)}</Text>
                  </Fact>
                  {row.status === 'closed' && row.closedAt ? (
                    <Text variant="small" tone="muted">
                      {t('chatReports.closedBy', {
                        name: row.closedByName ?? '',
                        when: formatMoment(row.closedAt),
                      })}
                    </Text>
                  ) : null}
                </Card>

                <View className="gap-2">
                  <Text
                    variant="caption"
                    tone="secondary"
                    className="font-bold uppercase tracking-wide"
                  >
                    {t('chatReports.lastMessages', { count: row.messages.length })}
                  </Text>
                  {row.messages.length === 0 ? (
                    <Text tone="secondary">{t('chatReports.noMessages')}</Text>
                  ) : (
                    <Card className="gap-4">
                      {row.messages.map((m, index) => (
                        <SnapshotLine key={`${m.at}-${index}`} message={m} />
                      ))}
                    </Card>
                  )}
                  <Text variant="small" tone="muted">
                    {t('chatReports.snapshotNote')}
                  </Text>
                </View>

                <View className="flex-row">
                  <Button
                    label={
                      row.status === 'open' ? t('chatReports.markHandled') : t('chatReports.reopen')
                    }
                    icon={row.status === 'open' ? CircleCheck : RotateCcw}
                    variant={row.status === 'open' ? 'primary' : 'ghost'}
                    loading={setClosed.isPending}
                    onPress={() => {
                      const closing = row.status === 'open';
                      setClosed.mutate(
                        { id: row.id, closed: closing },
                        {
                          onSuccess: () =>
                            toast.show(
                              closing
                                ? t('chatReports.closedToast')
                                : t('chatReports.reopenedToast'),
                            ),
                          onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                        },
                      );
                    }}
                  />
                </View>
              </View>
            )}
          </QueryView>
        )}
      </View>
    </PageBody>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Text variant="small" tone="secondary" className="w-24">
        {label}
      </Text>
      <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">{children}</View>
    </View>
  );
}

function SnapshotLine({ message }: { message: ReportedMessage }) {
  const { t } = useTranslation();
  const name = message.sender ?? t('chatReports.someone');
  return (
    <View className="flex-row gap-3">
      <ChatAvatar name={name} role={message.role} size="sm" />
      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="bodyStrong">{name}</Text>
          <RoleTag
            role={message.role}
            label={message.role ? t(`chat.roles.${message.role}`) : ''}
          />
          <Text variant="small" tone="muted">
            {timeLabel(message.at, t)}
          </Text>
        </View>
        <Text selectable>{messageSummary(toSummary(message), t)}</Text>
      </View>
    </View>
  );
}
