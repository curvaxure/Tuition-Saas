import { useQuery } from '@tanstack/react-query';
import { FileText, ImageOff } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Image, ListItem, Skeleton, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { formatBytes, isImageType } from '@/lib/files';
import { getFileLink } from '@/services/fileService';
import { openFile } from '@/services/openFile';

/** Ask for a new link this long before the current one expires. */
const LINK_MARGIN_MS = 20 * 1000;

export const fileKeys = {
  link: (fileId: string) => ['files', 'link', fileId] as const,
};

export function useFileLink(fileId: string | null) {
  return useQuery({
    queryKey: fileKeys.link(fileId ?? ''),
    queryFn: () => getFileLink(fileId ?? ''),
    enabled: Boolean(fileId),
    // No gcTime here: the client's default applies (tests set Infinity, so
    // no cache timer keeps Jest running).
    // View links are short (2 minutes, so a deleted file soon stops
    // loading); a link is fresh until shortly before it expires.
    staleTime: (query) =>
      query.state.data ? Math.max(0, query.state.data.expiresAt - Date.now() - LINK_MARGIN_MS) : 0,
  });
}

export interface FileViewerProps {
  fileId: string;
  /** What the file is, for screen readers ("Pune branch logo"). */
  label: string;
  /** Size of an image preview, from the tokens (default h-preview w-full). */
  imageClassName?: string;
}

/**
 * Shows an image inline; other files as a row that opens them with the
 * system (PDF, Word, PowerPoint, Excel). Links are signed for 2 minutes.
 */
export function FileViewer({
  fileId,
  label,
  imageClassName = 'h-preview w-full',
}: FileViewerProps) {
  const { t } = useTranslation();
  const link = useFileLink(fileId);
  const [broken, setBroken] = useState(false);
  const [retried, setRetried] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);

  if (link.isPending) return <Skeleton className={cn('rounded-md', imageClassName)} />;
  if (link.isError || !link.data) {
    return (
      <View className="flex-row items-center gap-2">
        <Icon icon={ImageOff} tone="muted" />
        <Text variant="small" tone="muted" className="flex-1">
          {t(toAppError(link.error).messageKey)}
        </Text>
      </View>
    );
  }

  if (isImageType(link.data.mimeType)) {
    return broken ? (
      <View className={cn('items-center justify-center rounded-md bg-subtle', imageClassName)}>
        <Icon icon={ImageOff} tone="muted" />
        <Text variant="small" tone="muted">
          {t('files.imageFailed')}
        </Text>
      </View>
    ) : (
      <Image
        source={{ uri: link.data.url }}
        // The signed URL changes every time; cache by file id instead.
        recyclingKey={fileId}
        contentFit="contain"
        accessibilityLabel={label}
        accessible
        onError={() => {
          // An expired link: ask for a new one once, then give up.
          if (retried) {
            setBroken(true);
          } else {
            setRetried(true);
            void link.refetch();
          }
        }}
        className={cn('rounded-md', imageClassName)}
      />
    );
  }

  return (
    <View className="gap-1">
      <ListItem
        icon={FileText}
        title={link.data.name}
        subtitle={formatBytes(link.data.size)}
        onPress={() => {
          setOpenError(null);
          openFile(fileId).catch((error: unknown) => setOpenError(t(toAppError(error).messageKey)));
        }}
      />
      {openError ? (
        <Text variant="small" tone="error" accessibilityRole="alert">
          {openError}
        </Text>
      ) : null}
    </View>
  );
}
