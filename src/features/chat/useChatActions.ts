import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import { fetchMessages, type ChatConversation } from '@/services/chatApi';
import { shareText } from '@/services/textExport';

import type { ConfirmContent } from './ConfirmSheet';
import { exportText, firstName } from './format';
import {
  useClearChat,
  useDeleteChat,
  useLeaveGroup,
  useReportChat,
  useSetBlocked,
  useSetFlags,
} from './queries';

export type DangerKey = 'export' | 'clear' | 'exit' | 'block' | 'unblock' | 'report' | 'delete';

export interface DangerItem {
  key: DangerKey;
  label: string;
}

/**
 * Everything the chat menu and the info screen can do, with the canvas
 * confirmations and toasts. `onLeftChat` runs after Delete chat.
 */
export function useChatActions(
  conversation: ChatConversation | undefined,
  meId: string,
  onLeftChat?: () => void,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const flags = useSetFlags();
  const clear = useClearChat();
  const remove = useDeleteChat();
  const block = useSetBlocked();
  const leave = useLeaveGroup();
  const report = useReportChat();
  const [asking, setAsking] = useState<DangerKey | null>(null);
  const [busy, setBusy] = useState(false);

  const c = conversation;
  const group = c?.kind === 'group';
  const name = group ? '' : (c?.title ?? '');
  const failed = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');

  const toggle = (key: 'favourite' | 'pinned' | 'muted') => {
    if (!c) return;
    const now = key === 'favourite' ? c.isFavourite : key === 'pinned' ? c.isPinned : c.isMuted;
    const words = {
      favourite: ['chat.toast.favOn', 'chat.toast.favOff'],
      pinned: ['chat.toast.pinOn', 'chat.toast.pinOff'],
      muted: ['chat.toast.muteOn', 'chat.toast.muteOff'],
    } as const;
    flags.mutate(
      { id: c.id, [key]: !now },
      { onSuccess: () => toast.show(t(words[key][now ? 1 : 0])), onError: failed },
    );
  };

  const danger: DangerItem[] = [];
  if (c) {
    danger.push({ key: 'export', label: t('chat.menu.export') });
    danger.push({ key: 'clear', label: t('chat.menu.clear') });
    if (group) {
      if (!c.hasLeft) danger.push({ key: 'exit', label: t('chat.menu.exit') });
    } else if (c.hasBlocked) {
      danger.push({ key: 'unblock', label: t('chat.menu.unblockName', { name }) });
    } else {
      danger.push({ key: 'block', label: t('chat.menu.block', { name }) });
    }
    danger.push({
      key: 'report',
      label: group ? t('chat.menu.reportGroup') : t('chat.menu.reportName', { name }),
    });
    danger.push({ key: 'delete', label: t('chat.menu.delete') });
  }

  const unblock = () => {
    if (!c) return;
    block.mutate(
      { id: c.id, blocked: false },
      { onSuccess: () => toast.show(t('chat.toast.unblocked', { name })), onError: failed },
    );
  };

  const run = (key: DangerKey) => (key === 'unblock' ? unblock() : setAsking(key));

  const confirmContent = (): ConfirmContent | null => {
    switch (asking) {
      case 'export':
        return {
          title: t('chat.confirm.exportTitle'),
          body: t('chat.confirm.exportBody'),
          button: t('chat.confirm.exportButton'),
          danger: false,
        };
      case 'clear':
        return {
          title: t('chat.confirm.clearTitle'),
          body: t('chat.confirm.clearBody'),
          button: t('chat.confirm.clearButton'),
          danger: true,
        };
      case 'block':
        return {
          title: t('chat.confirm.blockTitle', { name }),
          body: t('chat.confirm.blockBody', { first: firstName(name) }),
          button: t('chat.confirm.blockButton'),
          danger: true,
        };
      case 'report':
        return {
          title: group
            ? t('chat.confirm.reportGroupTitle')
            : t('chat.confirm.reportTitle', { name }),
          body: t('chat.confirm.reportBody'),
          button: t('chat.confirm.reportButton'),
          danger: true,
        };
      case 'delete':
        return {
          title: t('chat.confirm.deleteTitle'),
          body: t('chat.confirm.deleteBody'),
          button: t('chat.confirm.deleteButton'),
          danger: true,
        };
      case 'exit':
        return {
          title: t('chat.confirm.exitTitle'),
          body: t('chat.confirm.exitBody'),
          button: t('chat.confirm.exitButton'),
          danger: true,
        };
      default:
        return null;
    }
  };

  const confirm = async () => {
    if (!c || !asking) return;
    setBusy(true);
    try {
      if (asking === 'export') {
        const messages = (await fetchMessages(c.id, { limit: 500 })).reverse();
        await shareText(
          t('chat.export.fileName', { name: c.title }),
          exportText(c.title, messages, meId, t),
        );
        toast.show(t('chat.toast.exported'));
      } else if (asking === 'clear') {
        await clear.mutateAsync(c.id);
        toast.show(t('chat.toast.cleared'));
      } else if (asking === 'block') {
        await block.mutateAsync({ id: c.id, blocked: true });
        toast.show(t('chat.toast.blocked', { name }));
      } else if (asking === 'report') {
        await report.mutateAsync(c.id);
        toast.show(t('chat.toast.reported'));
      } else if (asking === 'delete') {
        await remove.mutateAsync(c.id);
        toast.show(t('chat.toast.deleted'));
        if (onLeftChat) onLeftChat();
        else if (router.canGoBack()) router.back();
      } else if (asking === 'exit') {
        await leave.mutateAsync(c.id);
        toast.show(t('chat.toast.left'));
      }
      setAsking(null);
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };

  return {
    toggle,
    danger,
    run,
    unblock,
    confirm: {
      content: confirmContent(),
      busy,
      onConfirm: () => void confirm(),
      onClose: () => setAsking(null),
    },
  };
}
