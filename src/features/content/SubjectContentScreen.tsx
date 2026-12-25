import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ChevronLeft,
  FileText,
  Info,
  NotebookPen,
  Pencil,
  Play,
  Plus,
  Search,
  Video,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { SubjectBanner } from '@/components/SubjectArt';
import { ListSearch } from '@/components/listSearch';
import { FileViewer } from '@/components/files/FileViewer';
import {
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  IconButton,
  ListItem,
  Text,
  useToast,
} from '@/components/ui';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatDate, formatIstTime, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatBytes } from '@/lib/files';
import { matchesText } from '@/lib/search';
import type { ContentItem } from '@/services/contentApi';
import { openFile } from '@/services/openFile';

import { CONTENT_FOLDER, useContentScope, type ContentSection } from './ContentHomeScreen';
import { AssignmentsTab } from '@/features/assignments/AssignmentsTab';
import { DoubtsTab } from '@/features/doubts/DoubtsTab';
import { QuizzesTab } from '@/features/quizzes/QuizzesTab';
import { useFeature } from '@/lib/useFeature';

import { ClassNoteEditor, NoteEditor, RecordingEditor } from './editors';
import { byLine } from './parts';
import { useContentList, useContentSubjects } from './queries';
import { RecordingPlayer } from './RecordingPlayer';

type Tab = 'notes' | 'recordings' | 'classNotes' | 'assignments' | 'quizzes' | 'doubts';
type Editing =
  | { kind: 'note'; item: ContentItem | null }
  | { kind: 'recording'; item: ContentItem | null }
  | { kind: 'class_note'; item: ContentItem };

/**
 * One batch and subject: Notes, Recordings, Class notes, Assignments,
 * (flag `quizzes`) Quizzes and (flag `doubtForum`) Doubts. People who
 * may post add and change them here; students read. Class notes are
 * written from the lecture page and can be changed here.
 */
export function SubjectContentScreen({ section }: { section: ContentSection }) {
  const { batchId = '', subjectId = '' } = useLocalSearchParams<{
    batchId: string;
    subjectId: string;
  }>();
  return <SubjectContentBody section={section} batchId={batchId} subjectId={subjectId} />;
}

/**
 * The page body for one batch and subject. `embedded`: inside the wide
 * office Content page (canvas W-A-Content right column), without the back
 * row and page padding.
 */
export function SubjectContentBody({
  section,
  batchId,
  subjectId,
  embedded = false,
}: {
  section: ContentSection;
  batchId: string;
  subjectId: string;
  embedded?: boolean;
}) {
  const { t } = useTranslation();
  const scope = useContentScope(section);
  const { isPastYear } = useActiveYear();
  const subjects = useContentSubjects(scope.branchId, scope.yearId, scope.ready);
  const list = useContentList(batchId, subjectId);
  const quizzesOn = useFeature('quizzes');
  const doubtsOn = useFeature('doubtForum');
  const [tab, setTab] = useState<Tab>('notes');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [query, setQuery] = useState('');

  const subject = subjects.data?.find(
    (row) => row.batchId === batchId && row.subjectId === subjectId,
  );
  const canPost = subject?.canPost === true && !(section === 'staff' && isPastYear);
  const items = list.data ?? [];
  const notes = items.filter((item) => item.kind === 'note');
  const recordings = items.filter((item) => item.kind === 'recording');
  const classNotes = items.filter((item) => item.kind === 'class_note');
  const matching = (rows: ContentItem[]) =>
    rows.filter((item) =>
      matchesText(query, [item.title, item.body, item.fileName, item.authorName]),
    );
  const tabItems = tab === 'notes' ? notes : tab === 'recordings' ? recordings : classNotes;
  const noMatch = tabItems.length > 0 && matching(tabItems).length === 0;
  const target = subject ? { branchId: subject.branchId, batchId, subjectId } : null;
  const home = `/${section}/${CONTENT_FOLDER[section]}`;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(home as never));
  const done = () => setEditing(null);

  const staff = section === 'staff';
  const Frame = embedded ? EmbeddedFrame : PageBody;
  return (
    <Frame>
      {embedded ? null : staff ? (
        // Canvas A-Subject .top: back, "Batch · Subject", "Content library · office".
        <View className="flex-row items-center gap-2.5">
          <IconButton
            icon={ChevronLeft}
            size={24}
            accessibilityLabel={t('content.home.staff')}
            onPress={goBack}
            className="-ml-2"
          />
          <View className="min-w-0 flex-1">
            <Heading variant="title" numberOfLines={1}>
              {subject ? `${subject.batchName} · ${subject.subjectName}` : t('content.home.staff')}
            </Heading>
            <Text variant="small" tone="muted" className="font-medium">
              {t('content.office.library')}
            </Text>
          </View>
        </View>
      ) : (
        <View className="flex-row">
          <Button
            label={t(`content.home.${section}`)}
            icon={ArrowLeft}
            variant="ghost"
            onPress={goBack}
          />
        </View>
      )}
      {subject ? (
        <View accessibilityRole="header">
          <SubjectBanner name={subject.subjectName} subtitle={subject.batchName} size="page" />
        </View>
      ) : null}
      {staff ? <SharedNote text={t('content.office.shared')} /> : null}
      <ChoiceChips
        label={t('content.show')}
        oneLine
        options={[
          { value: 'notes' as const, label: t('content.tabs.notes', { count: notes.length }) },
          {
            value: 'recordings' as const,
            label: t('content.tabs.recordings', { count: recordings.length }),
          },
          {
            value: 'classNotes' as const,
            label: t('content.tabs.classNotes', { count: classNotes.length }),
          },
          {
            value: 'assignments' as const,
            label: t('content.tabs.assignments', { count: subject?.assignments ?? 0 }),
          },
          ...(quizzesOn ? [{ value: 'quizzes' as const, label: t('content.tabs.quizzes') }] : []),
          ...(doubtsOn ? [{ value: 'doubts' as const, label: t('content.tabs.doubts') }] : []),
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setEditing(null);
          setQuery('');
        }}
      />
      {canPost && editing === null && (tab === 'notes' || tab === 'recordings') ? (
        <View className="flex-row">
          <Button
            label={tab === 'notes' ? t('content.note.add') : t('content.recording.add')}
            icon={Plus}
            variant="secondary"
            onPress={() =>
              setEditing(
                tab === 'notes' ? { kind: 'note', item: null } : { kind: 'recording', item: null },
              )
            }
          />
        </View>
      ) : null}
      {editing && target ? (
        editing.kind === 'note' ? (
          <NoteEditor
            key={editing.item?.id ?? 'new'}
            target={target}
            item={editing.item}
            onDone={done}
          />
        ) : editing.kind === 'recording' ? (
          <RecordingEditor
            key={editing.item?.id ?? 'new'}
            target={target}
            item={editing.item}
            onDone={done}
          />
        ) : editing.item.lectureId ? (
          <ClassNoteEditor
            key={editing.item.id}
            lectureId={editing.item.lectureId}
            branchId={target.branchId}
            note={{ id: editing.item.id, body: editing.item.body, fileId: editing.item.fileId }}
            onDone={done}
          />
        ) : null
      ) : null}
      {tab === 'assignments' ? (
        <AssignmentsTab section={section} target={target} canPost={canPost} />
      ) : tab === 'quizzes' ? (
        <QuizzesTab section={section} target={target} canPost={canPost} />
      ) : tab === 'doubts' ? (
        <DoubtsTab section={section} target={target} readOnly={section === 'staff' && isPastYear} />
      ) : (
        <QueryView
          pending={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
        >
          {tabItems.length > 1 ? (
            <ListSearch value={query} onChangeText={setQuery} hint={t('content.searchHint')} />
          ) : null}
          {noMatch ? (
            <EmptyState icon={Search} message={t('common.noMatch')} />
          ) : tab === 'notes' ? (
            <NotesList
              items={matching(notes)}
              onEdit={(item) => setEditing({ kind: 'note', item })}
            />
          ) : tab === 'recordings' ? (
            <RecordingsList
              items={matching(recordings)}
              onEdit={(item) => setEditing({ kind: 'recording', item })}
            />
          ) : (
            <ClassNotesList
              items={matching(classNotes)}
              onEdit={(item) => setEditing({ kind: 'class_note', item })}
            />
          )}
        </QueryView>
      )}
    </Frame>
  );
}

function EmbeddedFrame({ children }: { children: ReactNode }) {
  return <View className="gap-3.5">{children}</View>;
}

/** Canvas blue note (A-Content, A-Subject): content is shared with the teachers. */
export function SharedNote({ text }: { text: string }) {
  return (
    <Card tone="info" padded={false} className="flex-row items-center gap-2.5 px-3.5 py-2.5">
      <Icon icon={Info} size={18} tone="accent2" />
      <Text variant="small" className="flex-1">
        {text}
      </Text>
    </Card>
  );
}

function EditButton({ item, onEdit }: { item: ContentItem; onEdit: (item: ContentItem) => void }) {
  const { t } = useTranslation();
  if (!item.canEdit) return null;
  return (
    <IconButton
      icon={Pencil}
      accessibilityLabel={t('content.editItem', {
        title: item.title ?? t('content.classNote.title'),
      })}
      onPress={() => onEdit(item)}
    />
  );
}

function NotesList({
  items,
  onEdit,
}: {
  items: ContentItem[];
  onEdit: (item: ContentItem) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  if (items.length === 0) return <EmptyState icon={FileText} message={t('content.note.none')} />;
  return (
    <Card padded={false} className="w-full max-w-reading gap-0">
      {items.map((item, index) => (
        <View
          key={item.id}
          className={index < items.length - 1 ? 'border-b border-default' : undefined}
        >
          <View className="flex-row items-center">
            <View className="min-w-0 flex-1">
              <ListItem
                icon={FileText}
                title={item.title ?? ''}
                subtitle={[
                  byLine(item.authorName, item.createdAt),
                  formatBytes(item.fileSize ?? 0),
                ].join(' · ')}
                onPress={() =>
                  item.fileId
                    ? void openFile(item.fileId).catch((error: unknown) =>
                        toast.show(t(toAppError(error).messageKey), 'error'),
                      )
                    : undefined
                }
              />
            </View>
            <EditButton item={item} onEdit={onEdit} />
          </View>
          {item.body ? (
            <Text tone="secondary" className="px-4 pb-3">
              {item.body}
            </Text>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function RecordingsList({
  items,
  onEdit,
}: {
  items: ContentItem[];
  onEdit: (item: ContentItem) => void;
}) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<string | null>(null);
  if (items.length === 0) return <EmptyState icon={Video} message={t('content.recording.none')} />;
  return (
    <Card padded={false} className="w-full max-w-reading gap-0">
      {items.map((item, index) => (
        <View
          key={item.id}
          className={index < items.length - 1 ? 'border-b border-default' : undefined}
        >
          <View className="flex-row items-center">
            <View className="min-w-0 flex-1">
              <ListItem
                icon={playing === item.id ? Video : Play}
                title={item.title ?? ''}
                subtitle={
                  item.lectureStartsAt
                    ? t('content.recording.ofLecture', {
                        date: formatDate(istDate(item.lectureStartsAt)),
                        time: formatIstTime(item.lectureStartsAt),
                      })
                    : byLine(item.authorName, item.createdAt)
                }
                accessibilityHint={
                  playing === item.id ? t('content.recording.close') : t('content.recording.play')
                }
                onPress={() => setPlaying(playing === item.id ? null : item.id)}
              />
            </View>
            <EditButton item={item} onEdit={onEdit} />
          </View>
          {playing === item.id && item.youtubeId ? (
            <View className="px-4 pb-4">
              <RecordingPlayer videoId={item.youtubeId} title={item.title ?? ''} />
            </View>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function ClassNotesList({
  items,
  onEdit,
}: {
  items: ContentItem[];
  onEdit: (item: ContentItem) => void;
}) {
  const { t } = useTranslation();
  if (items.length === 0)
    return <EmptyState icon={NotebookPen} message={t('content.classNote.none')} />;
  return (
    <View className="w-full max-w-reading gap-3">
      {items.map((item) => (
        <Card key={item.id} className="gap-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="min-w-0 flex-1 gap-1">
              <Text variant="bodyStrong">
                {item.lectureStartsAt
                  ? t('content.classNote.lecture', {
                      date: formatDate(istDate(item.lectureStartsAt)),
                      time: formatIstTime(item.lectureStartsAt),
                    })
                  : t('content.classNote.title')}
              </Text>
              <Text variant="small" tone="secondary">
                {item.authorName}
              </Text>
            </View>
            <EditButton item={item} onEdit={onEdit} />
          </View>
          {item.body ? <Text>{item.body}</Text> : null}
          {item.fileId ? (
            <FileViewer fileId={item.fileId} label={t('content.classNote.photo')} />
          ) : null}
        </Card>
      ))}
    </View>
  );
}
