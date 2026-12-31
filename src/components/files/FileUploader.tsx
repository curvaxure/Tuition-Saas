import { RotateCcw, Upload } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ProgressBar, Text } from '@/components/ui';
import { AppError, toAppError } from '@/lib/errors';
import { ALL_TYPES, IMAGE_TYPES, type FileMimeType } from '@/lib/files';
import { uploadFile, type LocalFile, type UploadTarget } from '@/services/fileService';
import { browserOnline } from '@/services/fileTransfer';
import { pickFile, type PickSource } from '@/services/filePicker';

export interface FileUploaderProps {
  target: Omit<UploadTarget, 'types'>;
  /** Images open the photo library; documents the file picker. */
  source?: PickSource;
  types?: readonly FileMimeType[];
  label: string;
  /** Runs after R2 holds the file; throw to show the error here. */
  onUploaded: (fileId: string, file: LocalFile) => Promise<void> | void;
  disabled?: boolean;
  /** Shown beside the upload button, e.g. a Remove button. */
  aside?: ReactNode;
}

type State =
  | { step: 'idle' }
  | { step: 'uploading'; name: string; fraction: number }
  | { step: 'failed'; error: AppError; file: LocalFile | null };

/**
 * A failed upload. "No internet connection" only when the browser is
 * offline: online, a request that got no answer is storage or the server
 * refusing it (a bucket without a CORS rule), so it gets the storage message.
 */
function uploadError(error: unknown): AppError {
  const appError = toAppError(error);
  return appError.code === 'network' && browserOnline()
    ? new AppError('storage_failed', { cause: appError })
    : appError;
}

/** Pick, shrink images, upload with progress, then hand over the file id. */
export function FileUploader({
  target,
  source = 'documents',
  types = source === 'images' ? IMAGE_TYPES : ALL_TYPES,
  label,
  onUploaded,
  disabled,
  aside,
}: FileUploaderProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>({ step: 'idle' });

  const send = async (file: LocalFile) => {
    setState({ step: 'uploading', name: file.name, fraction: 0 });
    try {
      const fileId = await uploadFile(file, { ...target, types }, (fraction) =>
        setState({ step: 'uploading', name: file.name, fraction }),
      );
      await onUploaded(fileId, file);
      setState({ step: 'idle' });
    } catch (error) {
      setState({ step: 'failed', error: uploadError(error), file });
    }
  };

  const choose = async () => {
    let file: LocalFile | null;
    try {
      file = await pickFile(source, types);
    } catch (error) {
      setState({ step: 'failed', error: toAppError(error), file: null });
      return;
    }
    if (file) await send(file);
  };

  const imagesOnly = types.every((type) => (IMAGE_TYPES as readonly string[]).includes(type));

  if (state.step === 'uploading') {
    const percent = Math.round(state.fraction * 100);
    return (
      <View className="gap-2" accessibilityLiveRegion="polite">
        <View className="flex-row items-center gap-2">
          <Text variant="small" className="flex-1" numberOfLines={1}>
            {t('files.uploading', { name: state.name })}
          </Text>
          <Text variant="small" tone="secondary">
            {t('files.percent', { percent })}
          </Text>
        </View>
        <ProgressBar value={state.fraction} label={t('files.progress')} />
      </View>
    );
  }

  return (
    <View className="items-start gap-2">
      <View className="flex-row flex-wrap items-center gap-2">
        <Button
          label={label}
          icon={Upload}
          variant="secondary"
          onPress={() => void choose()}
          disabled={disabled}
        />
        {aside}
      </View>
      <Text variant="small" tone="muted">
        {imagesOnly ? t('files.allowedImages') : t('files.allowedAll')}
      </Text>
      {state.step === 'failed' ? (
        <View className="gap-2 self-stretch" accessibilityLiveRegion="polite">
          <Text variant="small" tone="error" accessibilityRole="alert">
            {t(state.error.messageKey)}
          </Text>
          {state.file &&
          state.error.code !== 'file_type' &&
          state.error.code !== 'file_too_large' ? (
            <Button
              label={t('files.retry')}
              icon={RotateCcw}
              variant="ghost"
              onPress={() => state.file && void send(state.file)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
