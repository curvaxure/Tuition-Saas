// The canvas "manage" template (A-Setup*, A-Exams, A-Announcements,
// SA-Branches, SA-Boards, SA-Years and their W- boards): one screen holds
// the list, an item's details and its add / edit form, so every item is
// viewed, edited and deleted where it lives (owner rule, 2026-12-19).
// Phones: list (search, rows, FAB) -> details (field rows, sticky Edit /
// Delete) -> form (sticky Cancel / Save). Tablet and desktop: a table
// with View / Edit / Delete per row beside a 380 px panel (canvas .md)
// that shows the picked item or the form.
import {
  Check,
  ChevronLeft,
  Eye,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import {
  Button,
  Card,
  ErrorState,
  Heading,
  Icon,
  IconButton,
  IconTile,
  ListItem,
  SearchField,
  SkeletonList,
  Text,
  type IconTileTone,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { useSetupRights } from './rights';

export interface ManageRow {
  key: string;
  title: string;
  subtitle?: string;
  /** Table cells after the name column, in the order of `columns`. */
  cells: readonly string[];
}

export interface ManageDetail {
  title: string;
  subtitle?: string;
  fields: readonly { label: string; value: string }[];
  /** A child list (canvas "Subjects taught in this class") or other extra block. */
  extra?: ReactNode;
  /** Why the item cannot be deleted (canvas lock card). */
  lock?: string;
  /** false hides Edit for this item (a sent announcement). */
  editable?: boolean;
}

export interface ManageDanger {
  /** Button label: "Delete", or "Make inactive" where rows are only hidden. */
  label: string;
  confirmTitle: string;
  /** What else uses it (canvas impact line). */
  body: string;
  /** A second, quieter line (canvas "You can bring it back..."). */
  note?: string;
  confirmLabel: string;
  run: () => Promise<void>;
}

export interface ManageLabels {
  /** "Add class" */
  add: string;
  /** "Search classes" */
  search: string;
  /** "5 classes" */
  count: string;
  /** Table head of the name column ("Class name"). */
  name: string;
  /** "Pick a class to see it here" */
  pickTitle: string;
  /** "Or add a new one. Every class can be viewed, edited and deleted." */
  pickBody: string;
  /** List empty (nothing added yet). */
  empty: string;
  /** "Try another word, or add a new class." */
  noMatch: string;
}

type View_ =
  { kind: 'list' } | { kind: 'detail'; key: string } | { kind: 'form'; key: string | null };

interface ManageContextValue {
  wide: boolean;
}
const ManageContext = createContext<ManageContextValue>({ wide: false });

export interface ManagePageProps {
  labels: ManageLabels;
  icon: LucideIcon;
  iconTone: IconTileTone;
  /** Table heads after the name column. */
  columns: readonly string[];
  rows: readonly ManageRow[];
  pending: boolean;
  error: boolean;
  onRetry: () => void;
  /** Section chips (canvas .chip-row) above the list. */
  nav?: ReactNode;
  /** A notice above the list (past year, pick a branch). */
  notice?: ReactNode;
  canAdd?: boolean;
  canEdit?: boolean;
  detail: (key: string) => ManageDetail | null;
  /** The add (key null) or edit form; call `done` when saved or cancelled. */
  form?: (key: string | null, done: () => void) => ReactNode;
  /** Opens add on a page of its own instead of `form` (canvas A-ExamNew). */
  onAdd?: () => void;
  /** Opens edit on a page of its own instead of `form`. */
  onEdit?: (key: string) => void;
  /** Starts on this item's details (coming back from a page of its own). */
  initialKey?: string;
  /** Make inactive / delete; shown only with the Full level (useSetupRights). */
  danger?: (key: string) => ManageDanger | null;
  /** More content under the list (for example class start dates). */
  footer?: ReactNode;
}

export function ManagePage({
  labels,
  icon,
  iconTone,
  columns,
  rows,
  pending,
  error,
  onRetry,
  nav,
  notice,
  canAdd = true,
  canEdit: canEditProp = true,
  detail,
  form,
  onAdd,
  onEdit,
  initialKey,
  danger: dangerProp,
  footer,
}: ManagePageProps) {
  const { t } = useTranslation();
  // Office staff levels: Edit adds and changes, Full also makes inactive.
  const rights = useSetupRights();
  const canEdit = canEditProp && rights.edit;
  const danger = canEdit && rights.full ? dangerProp : undefined;
  const wide = useBreakpoint() !== 'phone';
  const [rawView, setView] = useState<View_>(
    initialKey ? { kind: 'detail', key: initialKey } : { kind: 'list' },
  );
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = rows.filter((row) => matchesText(query, [row.title, row.subtitle ?? '']));

  // A row that went away (deleted, filtered by the branch picker) closes.
  const rawKey = rawView.kind === 'list' ? null : rawView.key;
  const rawDetail = rawKey ? detail(rawKey) : null;
  const view: View_ = rawKey && !rawDetail ? { kind: 'list' } : rawView;
  const openKey = view.kind === 'list' ? null : view.key;
  const current = rawDetail;

  const open = (key: string) => setView({ kind: 'detail', key });
  const edit = (key: string) => (onEdit ? onEdit(key) : setView({ kind: 'form', key }));
  const add = () => (onAdd ? onAdd() : setView({ kind: 'form', key: null }));
  const formDone = () =>
    setView(
      view.kind === 'form' && view.key ? { kind: 'detail', key: view.key } : { kind: 'list' },
    );
  const toList = () => setView({ kind: 'list' });

  const askedDanger = asking ? (danger?.(asking) ?? null) : null;
  const confirm = askedDanger ? (
    <Dialog
      visible
      alert
      title={askedDanger.confirmTitle}
      onClose={() => setAsking(null)}
      icon={<IconTile icon={Trash2} tone="r" />}
      actions={
        <>
          <Button
            label={t('setup.manage.keep')}
            variant="outline"
            className={wide ? undefined : 'flex-1'}
            disabled={busy}
            onPress={() => setAsking(null)}
          />
          <Button
            label={askedDanger.confirmLabel}
            variant="destructive"
            className={wide ? undefined : 'flex-1'}
            loading={busy}
            onPress={() => {
              setBusy(true);
              askedDanger
                .run()
                .then(() => {
                  setAsking(null);
                  toList();
                })
                .catch(() => undefined)
                .finally(() => setBusy(false));
            }}
          />
        </>
      }
    >
      {wide ? null : <IconTile icon={Trash2} tone="r" />}
      <Text variant="small" tone="secondary">
        {askedDanger.body}
      </Text>
      {askedDanger.note ? (
        <Text variant="small" tone="muted">
          {askedDanger.note}
        </Text>
      ) : null}
    </Dialog>
  ) : null;

  const list = pending ? <SkeletonList /> : error ? <ErrorState onRetry={onRetry} /> : null;

  if (!wide) {
    if (view.kind === 'form') {
      return (
        <ManageContext.Provider value={{ wide }}>
          {form?.(view.key, formDone)}
        </ManageContext.Provider>
      );
    }
    if (view.kind === 'detail' && current) {
      const act = danger?.(view.key) ?? null;
      return (
        <View className="flex-1">
          <SubHeader
            title={current.title}
            subtitle={current.subtitle}
            icon={ChevronLeft}
            backLabel={t('setup.manage.back')}
            onBack={toList}
          />
          <ScrollView contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2">
            <Card padded={false}>
              {current.fields.map((field, index) => (
                <View
                  key={field.label}
                  className={cn(
                    'min-h-14 justify-center px-4 py-3',
                    index > 0 && 'border-t border-default',
                  )}
                >
                  <Text variant="small" tone="muted">
                    {field.label}
                  </Text>
                  <Text variant="bodyStrong">{field.value}</Text>
                </View>
              ))}
            </Card>
            {current.extra}
            {current.lock ? <LockNote text={current.lock} /> : null}
          </ScrollView>
          {canEdit && (current.editable !== false || (act && !current.lock)) ? (
            <StickyBar>
              {current.editable !== false ? (
                <Button
                  label={t('setup.manage.edit')}
                  icon={Pencil}
                  variant="outline"
                  className="flex-1"
                  onPress={() => edit(view.key)}
                />
              ) : null}
              {act && !current.lock ? (
                <Button
                  label={act.label}
                  icon={Trash2}
                  variant="danger"
                  className="flex-1"
                  onPress={() => setAsking(view.key)}
                />
              ) : null}
            </StickyBar>
          ) : null}
          {confirm}
        </View>
      );
    }
    return (
      <View className="flex-1">
        <ScrollView
          contentContainerClassName={cn('w-full gap-3 px-4 pt-2', canAdd ? 'pb-24' : 'pb-7')}
        >
          {nav}
          {notice}
          <SearchField
            label={labels.search}
            value={query}
            onChangeText={setQuery}
            clearLabel={t('common.clearSearch')}
          />
          {list ??
            (shown.length ? (
              <Card padded={false}>
                {shown.map((row, index) => (
                  <ListItem
                    key={row.key}
                    icon={icon}
                    iconTone={iconTone}
                    title={row.title}
                    subtitle={row.subtitle}
                    divider={index > 0}
                    onPress={() => open(row.key)}
                  />
                ))}
              </Card>
            ) : (
              <NothingHere
                title={rows.length ? t('setup.manage.nothingMatches') : labels.empty}
                body={rows.length ? labels.noMatch : undefined}
              />
            ))}
          {footer}
        </ScrollView>
        {canAdd && canEdit ? <Fab label={labels.add} onPress={add} /> : null}
      </View>
    );
  }

  // Tablet and desktop: table + side panel.
  const selected = openKey;
  return (
    <ManageContext.Provider value={{ wide }}>
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Text variant="small" tone="muted" className="flex-1">
            {labels.count}
          </Text>
          <View className="w-64">
            <SearchField
              label={labels.search}
              value={query}
              onChangeText={setQuery}
              clearLabel={t('common.clearSearch')}
            />
          </View>
          {canAdd && canEdit ? <Button label={labels.add} icon={Plus} onPress={add} /> : null}
        </View>
        {nav}
        {notice}
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1">
            <Card padded={false}>
              {list ?? (
                <>
                  <ScrollView horizontal contentContainerClassName="min-w-full flex-col">
                    <View className="flex-row border-b border-default">
                      <HeadCell label={labels.name} />
                      {columns.map((column) => (
                        <HeadCell key={column} label={column} />
                      ))}
                      <View className="w-36 items-end px-3.5 py-2.5">
                        <Text
                          tone="muted"
                          className="font-bold text-caption uppercase tracking-eyebrow"
                        >
                          {t('setup.manage.actions')}
                        </Text>
                      </View>
                    </View>
                    {shown.map((row) => (
                      <View
                        key={row.key}
                        className={cn(
                          'flex-row items-center border-b border-default',
                          selected === row.key && 'bg-accent-soft',
                        )}
                      >
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => open(row.key)}
                          className="min-w-36 flex-1 px-3.5 py-3"
                        >
                          <Text variant="bodyStrong">{row.title}</Text>
                        </Pressable>
                        {row.cells.map((cell, index) => (
                          <View
                            key={columns[index] ?? index}
                            className="min-w-36 flex-1 px-3.5 py-3"
                          >
                            <Text>{cell}</Text>
                          </View>
                        ))}
                        <View className="w-36 flex-row justify-end px-2">
                          <RowAction
                            icon={Eye}
                            label={t('setup.manage.viewItem', { name: row.title })}
                            onPress={() => open(row.key)}
                          />
                          {canEdit && detail(row.key)?.editable !== false ? (
                            <RowAction
                              icon={Pencil}
                              label={t('setup.manage.editItem', { name: row.title })}
                              onPress={() => edit(row.key)}
                            />
                          ) : null}
                          {canEdit && danger?.(row.key) && !detail(row.key)?.lock ? (
                            <RowAction
                              icon={Trash2}
                              danger
                              label={t('setup.manage.deleteItem', { name: row.title })}
                              onPress={() => {
                                open(row.key);
                                setAsking(row.key);
                              }}
                            />
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                  {shown.length ? null : (
                    <View className="p-8">
                      <Text variant="small" tone="muted" className="text-center">
                        {rows.length
                          ? `${t('setup.manage.nothingMatches')}. ${labels.noMatch}`
                          : labels.empty}
                      </Text>
                    </View>
                  )}
                </>
              )}
            </Card>
            {footer ? <View className="mt-4.5">{footer}</View> : null}
          </View>
          <Card className="w-aside gap-3.5">
            {view.kind === 'form' ? (
              form?.(view.key, formDone)
            ) : view.kind === 'detail' && current ? (
              <WideDetail
                detail={current}
                onClose={toList}
                canEdit={canEdit}
                onEdit={() => edit(view.key)}
                dangerLabel={!current.lock ? danger?.(view.key)?.label : undefined}
                onDanger={() => setAsking(view.key)}
              />
            ) : (
              <View className="items-center gap-2.5 px-2 py-6">
                <IconTile icon={icon} tone={iconTone} />
                <Text variant="bodyStrong" className="text-center">
                  {labels.pickTitle}
                </Text>
                <Text variant="small" tone="muted" className="text-center">
                  {labels.pickBody}
                </Text>
              </View>
            )}
          </Card>
        </View>
      </ScrollView>
      {confirm}
    </ManageContext.Provider>
  );
}

function WideDetail({
  detail,
  onClose,
  canEdit,
  onEdit,
  dangerLabel,
  onDanger,
}: {
  detail: ManageDetail;
  onClose: () => void;
  canEdit: boolean;
  onEdit: () => void;
  dangerLabel?: string;
  onDanger: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Heading variant="heading">{detail.title}</Heading>
          {detail.subtitle ? (
            <Text variant="small" tone="muted">
              {detail.subtitle}
            </Text>
          ) : null}
        </View>
        <RowAction icon={X} label={t('setup.manage.close')} onPress={onClose} />
      </View>
      <View className="gap-2.5">
        {detail.fields.map((field) => (
          <View key={field.label}>
            <Text variant="caption" tone="muted">
              {field.label}
            </Text>
            <Text variant="bodyStrong">{field.value}</Text>
          </View>
        ))}
      </View>
      {detail.extra ? (
        <View className="gap-2 border-t border-default pt-3">{detail.extra}</View>
      ) : null}
      {detail.lock ? <LockNote text={detail.lock} /> : null}
      {canEdit && (detail.editable !== false || dangerLabel) ? (
        <View className="flex-row gap-2">
          {detail.editable !== false ? (
            <Button
              label={t('setup.manage.edit')}
              icon={Pencil}
              variant="outline"
              className="flex-1"
              onPress={onEdit}
            />
          ) : null}
          {dangerLabel ? (
            <Button
              label={dangerLabel}
              icon={Trash2}
              variant="danger"
              className="flex-1"
              onPress={onDanger}
            />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

/**
 * The add / edit form inside a manage page. Phones: its own screen with a
 * close button, scrolling fields and a sticky Cancel + Save bar (canvas
 * .sticky). Wide: the side panel's content.
 */
export function ManageForm({
  title,
  children,
  onSave,
  onCancel,
  saving,
  errorMessage,
  saveLabel,
}: {
  title: string;
  children: ReactNode;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  errorMessage?: string | null;
  saveLabel: string;
}) {
  const { t } = useTranslation();
  const { wide } = useContext(ManageContext);
  const error = errorMessage ? (
    <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {errorMessage}
    </Text>
  ) : null;
  const buttons = (
    <>
      <Button label={t('setup.cancel')} variant="ghost" disabled={saving} onPress={onCancel} />
      <Button label={saveLabel} icon={Check} loading={saving} className="flex-1" onPress={onSave} />
    </>
  );
  if (wide) {
    return (
      <>
        <View className="flex-row items-center justify-between gap-2">
          <Heading variant="heading" className="flex-1">
            {title}
          </Heading>
          <RowAction icon={X} label={t('setup.manage.closeForm')} onPress={onCancel} />
        </View>
        <View className="gap-3.5">{children}</View>
        {error}
        <View className="flex-row gap-2">{buttons}</View>
      </>
    );
  }
  return (
    <View className="flex-1">
      <SubHeader title={title} icon={X} backLabel={t('setup.manage.closeForm')} onBack={onCancel} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2"
      >
        {children}
        {error}
      </ScrollView>
      <StickyBar>{buttons}</StickyBar>
    </View>
  );
}

/** A child list in an item's details: a heading with its add button (canvas .sec). */
export function ManageChildren({
  label,
  addLabel,
  onAdd,
  items,
  emptyText,
}: {
  label: string;
  addLabel?: string;
  onAdd?: () => void;
  items: readonly string[];
  emptyText: string;
}) {
  const { wide } = useContext(ManageContext);
  return (
    <View className="gap-2">
      <View className="mt-1.5 flex-row items-center justify-between gap-2">
        {wide ? (
          <Text variant="bodyStrong">{label}</Text>
        ) : (
          <Heading variant="heading">{label}</Heading>
        )}
        {addLabel && onAdd ? (
          <Button label={addLabel} icon={Plus} variant="ghost" size="sm" onPress={onAdd} />
        ) : null}
      </View>
      {items.length === 0 ? (
        wide ? (
          <Text variant="small" tone="muted">
            {emptyText}
          </Text>
        ) : (
          <Card tone="accentSoft">
            <Text variant="small" tone="secondary">
              {emptyText}
            </Text>
          </Card>
        )
      ) : wide ? (
        <View className="flex-row flex-wrap gap-2">
          {items.map((item) => (
            <View
              key={item}
              className="h-9 justify-center rounded-full border border-strong bg-surface px-3.5"
            >
              <Text variant="label" tone="secondary">
                {item}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Card padded={false}>
          {items.map((item, index) => (
            <View
              key={item}
              className={cn(
                'min-h-13 justify-center px-4 py-3',
                index > 0 && 'border-t border-default',
              )}
            >
              <Text variant="bodyStrong" numberOfLines={1}>
                {item}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

/** Canvas .top inside a phone screen: back (or close), title and a line under it. */
export function SubHeader({
  title,
  subtitle,
  icon,
  backLabel,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  backLabel: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-2.5 px-4 pb-2 pt-1">
      <IconButton
        icon={icon}
        size={24}
        accessibilityLabel={backLabel}
        onPress={onBack}
        className="-ml-2"
      />
      <View className="min-w-0 flex-1">
        <Heading variant="title" numberOfLines={1}>
          {title}
        </Heading>
        {subtitle ? (
          <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Canvas .sticky: the action bar at the foot of a phone screen. */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <View className="flex-row gap-2.5 border-t border-default bg-surface px-4 pb-4.5 pt-3">
      {children}
    </View>
  );
}

/** Canvas .fab: the yellow add button over the list, bottom right. */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="absolute bottom-4 right-4 h-14 flex-row items-center gap-2 rounded-card bg-accent px-5 shadow-lg hover:bg-accent-strong active:bg-accent-strong"
    >
      <Icon icon={Plus} size={20} tone="onAccent" />
      <Text tone="onAccent" className="font-bold">
        {label}
      </Text>
    </Pressable>
  );
}

/** Canvas empty card: a search tile, a bold line and a hint, centred. */
export function NothingHere({ title, body }: { title: string; body?: string }) {
  return (
    <Card className="items-center px-4 py-7">
      <IconTile icon={Search} tone="n" />
      <Text variant="bodyStrong" className="text-center">
        {title}
      </Text>
      {body ? (
        <Text variant="small" tone="muted" className="text-center">
          {body}
        </Text>
      ) : null}
    </Card>
  );
}

function LockNote({ text }: { text: string }) {
  return (
    <Card tone="accentSoft" className="flex-row gap-2.5">
      <Icon icon={Lock} size={18} tone="warning" />
      <Text variant="small" tone="secondary" className="flex-1">
        {text}
      </Text>
    </Card>
  );
}

function HeadCell({ label }: { label: string }) {
  return (
    <View className="min-w-36 flex-1 px-3.5 py-2.5">
      <Text tone="muted" className="font-bold text-caption uppercase tracking-eyebrow">
        {label}
      </Text>
    </View>
  );
}

/** Canvas .ibtn: a 36 px icon button in a table row (48 px touch area). */
function RowAction({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      className="h-9 w-9 items-center justify-center rounded-lg hover:bg-subtle active:bg-subtle"
    >
      <Icon icon={icon} size={18} tone={danger ? 'error' : 'secondary'} />
    </Pressable>
  );
}
