import { Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FileUploader } from '@/components/files/FileUploader';
import { FileViewer } from '@/components/files/FileViewer';
import { Button, Text, useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import type { UploadTarget } from '@/services/fileService';

interface LogoFieldProps {
  /** The logo now in use, or null. */
  fileId: string | null;
  /** Accessible name of the image. */
  alt: string;
  /** Where an upload goes (branch logo or organisation logo). */
  target: Omit<UploadTarget, 'types'>;
  /** Saves the new logo, or removes it (null). */
  onSet: (fileId: string | null) => Promise<void>;
  saving: boolean;
  /** Shown when there is no logo. */
  emptyText: string;
  hint: string;
}

/**
 * Shows a logo with Upload/Change and Remove. Used for the organisation
 * logo and each branch's own logo; saved as soon as it changes.
 */
export function LogoField({ fileId, alt, target, onSet, saving, emptyText, hint }: LogoFieldProps) {
  const { t } = useTranslation();
  const toast = useToast();

  return (
    <View className="gap-2">
      {fileId ? (
        <View className="h-thumb w-thumb items-center justify-center rounded-md border border-default bg-surface p-2">
          <FileViewer fileId={fileId} label={alt} imageClassName="h-full w-full" />
        </View>
      ) : (
        <Text variant="small" tone="muted">
          {emptyText}
        </Text>
      )}
      <FileUploader
        target={target}
        source="images"
        label={fileId ? t('setup.branches.logoChange') : t('setup.branches.logoUpload')}
        disabled={saving}
        aside={
          fileId ? (
            <Button
              label={t('setup.branches.logoRemove')}
              icon={Trash2}
              variant="ghost"
              loading={saving}
              onPress={() =>
                onSet(null)
                  .then(() => toast.show(t('setup.branches.logoRemoved')))
                  .catch((error: unknown) => toast.show(t(toAppError(error).messageKey), 'error'))
              }
            />
          ) : null
        }
        onUploaded={async (uploaded) => {
          await onSet(uploaded);
          toast.show(t('setup.branches.logoSaved'));
        }}
      />
      <Text variant="small" tone="muted">
        {hint}
      </Text>
    </View>
  );
}
