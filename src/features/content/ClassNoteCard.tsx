import { NotebookPen } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FileViewer } from '@/components/files/FileViewer';
import { Button, Card, Text } from '@/components/ui';
import type { Lecture } from '@/services/timetableApi';

import { ClassNoteEditor } from './editors';
import { useClassNote } from './queries';

/**
 * The lecture's class note on the lecture page. Teachers write it once
 * the lecture has started (the database checks who may); students read
 * it. Hidden when there is nothing to show or write.
 */
export function ClassNoteCard({
  lecture,
  canWrite,
}: {
  lecture: Lecture;
  /** A teacher, and the lecture has started and is not cancelled. */
  canWrite: boolean;
}) {
  const { t } = useTranslation();
  const classNote = useClassNote(lecture.id);
  const [editing, setEditing] = useState(false);
  const data = classNote.data;
  if (!data) return null;
  const { note } = data;
  if (!note && !canWrite) return null;

  if (editing) {
    return (
      <View className="w-full max-w-reading">
        <ClassNoteEditor
          lectureId={lecture.id}
          branchId={data.branchId}
          note={note}
          onDone={() => setEditing(false)}
        />
      </View>
    );
  }

  return (
    <Card className="w-full max-w-reading gap-3">
      <Text variant="bodyStrong">{t('content.classNote.title')}</Text>
      {note ? (
        <>
          {note.body ? <Text>{note.body}</Text> : null}
          {note.fileId ? (
            <FileViewer fileId={note.fileId} label={t('content.classNote.photo')} />
          ) : null}
        </>
      ) : (
        <Text tone="secondary">{t('content.classNote.about')}</Text>
      )}
      {canWrite ? (
        <View className="flex-row">
          <Button
            label={note ? t('content.classNote.edit') : t('content.classNote.write')}
            icon={NotebookPen}
            variant="secondary"
            onPress={() => setEditing(true)}
          />
        </View>
      ) : null}
    </Card>
  );
}
