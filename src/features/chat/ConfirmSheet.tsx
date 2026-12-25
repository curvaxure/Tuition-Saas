import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import { ChatSheet } from './ChatSheet';

export interface ConfirmContent {
  title: string;
  body: string;
  button: string;
  danger: boolean;
}

/** "Clear this chat?" and the like: one main button and Cancel (canvas). */
export function ConfirmSheet({
  content,
  busy,
  onConfirm,
  onClose,
}: {
  content: ConfirmContent | null;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ChatSheet
      visible={content !== null}
      onClose={onClose}
      title={content?.title ?? ''}
      subtitle={content?.body}
      closeLabel={t('chat.confirm.cancel')}
    >
      <Button
        variant={content?.danger ? 'danger' : 'primary'}
        fullWidth
        loading={busy}
        onPress={onConfirm}
        label={content?.button ?? ''}
      />
      <Button variant="ghost" fullWidth onPress={onClose} label={t('chat.confirm.cancel')} />
    </ChatSheet>
  );
}
