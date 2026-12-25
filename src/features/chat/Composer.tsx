import { FileText, ImageIcon, Link2, Paperclip, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Text, TextField, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { ALL_TYPES, IMAGE_TYPES } from '@/lib/files';
import type { NewMessage } from '@/services/chatApi';
import { uploadFile } from '@/services/fileService';
import { pickFile } from '@/services/filePicker';
import { useTheme } from '@/theme/ThemeProvider';

import { ChatSheet } from './ChatSheet';

const URL_PATTERN = /^https?:\/\/\S+$/i;

/**
 * The bar under a chat (canvas `.comp`): attach, message, send. Attach
 * opens Share (Document, Photo, Link); files go to R2 first (area chat).
 */
export function Composer({ onSend }: { onSend: (message: NewMessage) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [draft, setDraft] = useState('');
  const [sheet, setSheet] = useState<'attach' | 'link' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');

  const send = () => {
    const body = draft.trim();
    if (!body) return;
    onSend({ kind: 'text', body });
    setDraft('');
  };

  const attach = async (source: 'images' | 'documents') => {
    setSheet(null);
    try {
      const file = await pickFile(source, source === 'images' ? IMAGE_TYPES : ALL_TYPES);
      if (!file) return;
      setUploading(true);
      const fileId = await uploadFile(file, {
        area: 'chat',
        branchId: null,
        types: source === 'images' ? IMAGE_TYPES : ALL_TYPES,
      });
      if (source === 'images') {
        onSend({ kind: 'image', fileId, body: draft.trim() || undefined });
        setDraft('');
      } else {
        onSend({ kind: 'file', fileId });
      }
    } catch (error) {
      toast.show(t(toAppError(error).messageKey), 'error');
    } finally {
      setUploading(false);
    }
  };

  const sendLink = () => {
    const url = linkUrl.trim();
    if (!URL_PATTERN.test(url)) return;
    onSend({ kind: 'link', url, body: linkText.trim() || undefined });
    setLinkUrl('');
    setLinkText('');
    setSheet(null);
  };

  return (
    <>
      <View
        style={{ paddingBottom: Math.max(insets.bottom, 18) }}
        className="flex-row items-center gap-2 border-t border-default bg-surface px-3 pt-2.5"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.conversation.attach')}
          aria-busy={uploading}
          disabled={uploading}
          onPress={() => setSheet('attach')}
          className="h-12 w-12 items-center justify-center rounded-full active:opacity-70"
        >
          <Icon icon={Paperclip} size={24} tone={uploading ? 'muted' : 'secondary'} />
        </Pressable>
        <View className="h-12 min-w-0 flex-1 flex-row items-center rounded-full bg-subtle px-4">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={
              uploading ? t('chat.attach.uploading') : t('chat.conversation.placeholder')
            }
            placeholderTextColor={colors['--text-muted']}
            accessibilityLabel={t('chat.conversation.placeholder')}
            multiline
            maxLength={4000}
            onSubmitEditing={send}
            submitBehavior="submit"
            className="max-h-24 flex-1 font-sans text-body text-primary outline-none"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.conversation.send')}
          aria-disabled={!draft.trim()}
          onPress={send}
          className={cn(
            'h-12 w-12 items-center justify-center rounded-full bg-accent active:opacity-80',
            !draft.trim() && 'opacity-60',
          )}
        >
          <Icon icon={Send} size={20} tone="onAccent" />
        </Pressable>
      </View>

      <ChatSheet
        visible={sheet === 'attach'}
        onClose={() => setSheet(null)}
        title={t('chat.attach.title')}
        closeLabel={t('chat.confirm.cancel')}
      >
        <View className="flex-row gap-3">
          <AttachTile
            icon={FileText}
            tint="bg-error-soft"
            tone="error"
            label={t('chat.attach.document')}
            onPress={() => void attach('documents')}
          />
          <AttachTile
            icon={ImageIcon}
            tint="bg-accent3-soft"
            tone="accent3"
            label={t('chat.attach.photo')}
            onPress={() => void attach('images')}
          />
          <AttachTile
            icon={Link2}
            tint="bg-accent2-soft"
            tone="accent2"
            label={t('chat.attach.link')}
            onPress={() => setSheet('link')}
          />
        </View>
      </ChatSheet>

      <ChatSheet
        visible={sheet === 'link'}
        onClose={() => setSheet(null)}
        title={t('chat.attach.linkTitle')}
        closeLabel={t('chat.confirm.cancel')}
      >
        <TextField
          label={t('chat.attach.linkUrl')}
          value={linkUrl}
          onChangeText={setLinkUrl}
          placeholder={t('chat.attach.linkUrlPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <TextField
          label={t('chat.attach.linkText')}
          value={linkText}
          onChangeText={setLinkText}
          maxLength={200}
        />
        <Button
          label={t('chat.attach.linkSend')}
          fullWidth
          disabled={!URL_PATTERN.test(linkUrl.trim())}
          onPress={sendLink}
        />
      </ChatSheet>
    </>
  );
}

function AttachTile({
  icon,
  tint,
  tone,
  label,
  onPress,
}: {
  icon: typeof FileText;
  tint: string;
  tone: 'error' | 'accent2' | 'accent3';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-1 items-center gap-2 rounded-card border border-default bg-surface px-2 py-3.5 hover:bg-subtle"
    >
      <View className={cn('h-9 w-9 items-center justify-center rounded-lg', tint)}>
        <Icon icon={icon} size={20} tone={tone} />
      </View>
      <Text variant="small" className="font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}
