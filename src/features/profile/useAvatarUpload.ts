import { useState } from 'react';

import { toAppError } from '@/lib/errors';
import { IMAGE_TYPES } from '@/lib/files';
import { pickFile } from '@/services/filePicker';
import { uploadFile } from '@/services/fileService';

/**
 * Picks a photo, uploads it and hands the file id to `onUploaded`.
 * `progress` is null when nothing is uploading.
 */
export function useAvatarUpload(
  onUploaded: (fileId: string) => void,
  onError: (messageKey: ReturnType<typeof toAppError>['messageKey']) => void,
) {
  const [progress, setProgress] = useState<number | null>(null);
  const choose = async () => {
    try {
      const file = await pickFile('images', IMAGE_TYPES);
      if (!file) return;
      setProgress(0);
      const fileId = await uploadFile(
        file,
        { area: 'avatar', branchId: null, types: IMAGE_TYPES },
        setProgress,
      );
      onUploaded(fileId);
    } catch (error) {
      onError(toAppError(error).messageKey);
    } finally {
      setProgress(null);
    }
  };
  return { progress, choose };
}
