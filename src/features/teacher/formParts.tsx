// Parts of the teacher's "new / change" pages, drawn to the canvas boards
// T-AssignmentNew, W-T-AssignmentNew, T-QuizNew and W-T-QuizNew: the page
// head (title and "9A · Maths"), the flat card of file rows with
// "Attach a file", the two-up field grid (.grid2), and the foot with the
// outline and yellow buttons (phone .sticky, web right-aligned). Tokens
// only (ui-context.md).
import { FileText, Paperclip, RotateCcw, X, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  IconButton,
  ListItem,
  ProgressBar,
  Text,
  type IconTileTone,
} from '@/components/ui';
import { AppError, toAppError } from '@/lib/errors';
import { ALL_TYPES, formatBytes } from '@/lib/files';
import { uploadFile, type LocalFile } from '@/services/fileService';
import { pickFile } from '@/services/filePicker';

import { useWide } from './parts';

/** A file a form holds: the saved one, or one just uploaded. */
export interface FormFile {
  id: string;
  name: string;
  size: number;
}

/** "PDF · 420 KB" from the file name and size. */
export function fileLine(file: Pick<FormFile, 'name' | 'size'>): string {
  const dot = file.name.lastIndexOf('.');
  const kind = dot > 0 ? file.name.slice(dot + 1).toUpperCase() : '';
  const size = file.size > 0 ? formatBytes(file.size) : '';
  return [kind, size].filter(Boolean).join(' · ');
}

/** Canvas .top of a "new" page inside the body: the title and the class under it. */
export function FormHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <View>
      <Text accessibilityRole="header" variant="title" numberOfLines={1}>
        {title}
      </Text>
      {sub ? (
        <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

/** Canvas .grid2: two fields side by side, 10 apart. */
export function FieldPair({ children }: { children: ReactNode }) {
  return <View className="flex-row items-start gap-2.5">{children}</View>;
}

/** One half of a FieldPair. */
export function FieldHalf({ children }: { children?: ReactNode }) {
  return <View className="min-w-0 flex-1">{children}</View>;
}

/** Canvas field label (.field label): 13 semibold, ink2. */
export function FieldLabel({ label }: { label: string }) {
  return (
    <Text variant="small" tone="secondary" className="font-semibold">
      {label}
    </Text>
  );
}

/**
 * Canvas web .card with a heading (.between .h2) holding a group of
 * fields; on phones the fields stand in the page with no card.
 */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const wide = useWide();
  if (!wide) return <View className="gap-3">{children}</View>;
  return (
    <Card className="gap-3.5">
      <Text variant="heading">{title}</Text>
      {children}
    </Card>
  );
}

/**
 * The page body: phone one column (gap 12), web the canvas .md two columns
 * (main, and the 380 px side column with the settings).
 */
export function FormColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const wide = useWide();
  if (!wide)
    return (
      <View className="gap-3">
        {main}
        {side}
      </View>
    );
  return (
    <View className="flex-row items-start gap-4.5">
      <View className="min-w-0 flex-1 gap-4">{main}</View>
      <View className="w-aside gap-4">{side}</View>
    </View>
  );
}

/**
 * The form's foot: phone the canvas .sticky pair (outline, then the yellow
 * button taking the rest); web right-aligned under the columns.
 */
export function FormFoot({
  cancelLabel,
  onCancel,
  saveLabel,
  saveIcon,
  onSave,
  saving,
  disabled,
  errorMessage,
}: {
  cancelLabel: string;
  onCancel: () => void;
  saveLabel: string;
  saveIcon?: LucideIcon;
  onSave: () => void;
  saving: boolean;
  disabled?: boolean;
  errorMessage?: string | null;
}) {
  const wide = useWide();
  return (
    <View className="gap-2.5">
      {errorMessage ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      ) : null}
      <View
        className={
          wide ? 'flex-row justify-end gap-2.5' : 'flex-row gap-2.5 border-t border-default pt-3'
        }
      >
        <Button label={cancelLabel} variant="outline" disabled={saving} onPress={onCancel} />
        <Button
          label={saveLabel}
          icon={saveIcon}
          loading={saving}
          disabled={disabled}
          onPress={onSave}
          className={wide ? undefined : 'flex-1'}
        />
      </View>
    </View>
  );
}

type Upload =
  | { step: 'idle' }
  | { step: 'uploading'; name: string; fraction: number }
  | { step: 'failed'; error: AppError; file: LocalFile | null };

/**
 * Canvas flat card of files: the file held (.ico p, name, "PDF · 420 KB",
 * an X to take it off) and the "Attach a file" row (.ico n) that picks,
 * uploads with progress and hands the file over.
 */
export function AttachCard({
  branchId,
  file,
  onChange,
  attachLabel,
  hint,
  disabled,
  hintTone = 'muted',
  icon = FileText,
  iconTone = 'p',
}: {
  branchId: string;
  file: FormFile | null;
  onChange: (file: FormFile | null) => void;
  /** "Attach a file", or "Replace file" when one is held. */
  attachLabel: string;
  /** Under the attach row, e.g. what may be sent. */
  hint: string;
  hintTone?: 'muted' | 'error';
  disabled?: boolean;
  icon?: LucideIcon;
  iconTone?: IconTileTone;
}) {
  const { t } = useTranslation();
  const [upload, setUpload] = useState<Upload>({ step: 'idle' });

  const send = async (picked: LocalFile) => {
    setUpload({ step: 'uploading', name: picked.name, fraction: 0 });
    try {
      const id = await uploadFile(picked, { area: 'content', branchId, types: ALL_TYPES }, (f) =>
        setUpload({ step: 'uploading', name: picked.name, fraction: f }),
      );
      onChange({ id, name: picked.name, size: picked.size });
      setUpload({ step: 'idle' });
    } catch (error) {
      setUpload({ step: 'failed', error: toAppError(error), file: picked });
    }
  };

  const choose = async () => {
    let picked: LocalFile | null;
    try {
      picked = await pickFile('documents', ALL_TYPES);
    } catch (error) {
      setUpload({ step: 'failed', error: toAppError(error), file: null });
      return;
    }
    if (picked) await send(picked);
  };

  return (
    <Card padded={false}>
      {file ? (
        <ListItem
          icon={icon}
          iconTone={iconTone}
          title={file.name}
          subtitle={fileLine(file)}
          right={
            <IconButton
              icon={X}
              accessibilityLabel={t('teacherForms.removeFile', { name: file.name })}
              disabled={disabled}
              onPress={() => onChange(null)}
            />
          }
        />
      ) : null}
      {upload.step === 'uploading' ? (
        <View className="gap-2 border-t border-default px-4 py-3" accessibilityLiveRegion="polite">
          <View className="flex-row items-center gap-2">
            <Text variant="small" className="flex-1" numberOfLines={1}>
              {t('files.uploading', { name: upload.name })}
            </Text>
            <Text variant="small" tone="secondary">
              {t('files.percent', { percent: Math.round(upload.fraction * 100) })}
            </Text>
          </View>
          <ProgressBar value={upload.fraction} label={t('files.progress')} />
        </View>
      ) : (
        <ListItem
          divider={file !== null}
          icon={Paperclip}
          iconTone="n"
          title={attachLabel}
          subtitle={hintTone === 'error' ? undefined : hint}
          right={<></>}
          disabled={disabled}
          onPress={() => void choose()}
        />
      )}
      {hintTone === 'error' && upload.step !== 'uploading' ? (
        <Text variant="small" tone="error" accessibilityRole="alert" className="px-4 pb-3">
          {hint}
        </Text>
      ) : null}
      {upload.step === 'failed' ? (
        <View className="gap-2 px-4 pb-3" accessibilityLiveRegion="polite">
          <Text variant="small" tone="error" accessibilityRole="alert">
            {t(upload.error.messageKey)}
          </Text>
          {upload.file &&
          upload.error.code !== 'file_type' &&
          upload.error.code !== 'file_too_large' ? (
            <View className="flex-row">
              <Button
                label={t('files.retry')}
                icon={RotateCcw}
                variant="ghost"
                onPress={() => upload.file && void send(upload.file)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
