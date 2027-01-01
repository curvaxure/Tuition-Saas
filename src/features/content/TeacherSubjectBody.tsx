// The teacher's page of one batch and subject (canvas T-Subject, T-Chapter
// and the right side of W-T-Classes): the class banner, the "shared with
// the office" note, type chips and the content grouped by type, each group
// with its "+ Add" link; Assignments, Quizzes and Doubts open their tabs.
// The app has no chapters, so the canvas chapter list is not shown.
import {
  ClipboardCheck,
  Eye,
  FileText,
  CircleHelp,
  MessageCircleQuestion,
  PenLine,
  Pencil,
  Play,
  Plus,
  UserCheck,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { FileViewer } from '@/components/files/FileViewer';
import {
  Button,
  Card,
  Icon,
  IconButton,
  IconTile,
  ListItem,
  Text,
  useToast,
} from '@/components/ui';
import { AssignmentsTab } from '@/features/assignments/AssignmentsTab';
import { useSession } from '@/features/auth/SessionProvider';
import { DoubtsTab } from '@/features/doubts/DoubtsTab';
import { QuizzesTab } from '@/features/quizzes/QuizzesTab';
import { Eyebrow, LinkText } from '@/features/teacher/parts';
import { SUBJECT_GLYPH } from '@/features/teacher/subjectGlyph';
import { formatDate, formatIstTime, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatBytes } from '@/lib/files';
import { useFeature } from '@/lib/useFeature';
import type { ContentItem, ContentSubject } from '@/services/contentApi';
import { openFile } from '@/services/openFile';
import { SUBJECT_INK, subjectColour, subjectKind } from '@/theme/subjects';

import { ClassNoteEditor, RecordingEditor } from './editors';
import { contentCounts } from './parts';
import { useContentList } from './queries';
import { RecordingPlayer } from './RecordingPlayer';
import { TeacherNoteEditor } from './TeacherNoteEditor';

type Kind = 'all' | 'notes' | 'recordings' | 'classNotes' | 'assignments' | 'quizzes' | 'doubts';
type Editing =
  | { kind: 'note'; item: ContentItem | null }
  | { kind: 'recording'; item: ContentItem | null }
  | { kind: 'class_note'; item: ContentItem };

/** "9A · Maths" */
export const className = (subject: Pick<ContentSubject, 'batchName' | 'subjectName'>) =>
  `${subject.batchName} · ${subject.subjectName}`;

/**
 * The content of one class. `subject` is the row from the teacher's class
 * list; `canPost` false keeps it read only.
 */
export function TeacherSubjectBody({ subject }: { subject: ContentSubject }) {
  const { t } = useTranslation();
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const list = useContentList(subject.batchId, subject.subjectId);
  const quizzesOn = useFeature('quizzes');
  const doubtsOn = useFeature('doubtForum');
  const [kind, setKind] = useState<Kind>('all');
  const [editing, setEditing] = useState<Editing | null>(null);
  const canPost = subject.canPost;
  // Another batch, read through the shared library: notes and recordings only.
  const library = subject.library === true;
  const target = {
    branchId: subject.branchId,
    batchId: subject.batchId,
    subjectId: subject.subjectId,
  };
  const items = list.data ?? [];
  const notes = items.filter((item) => item.kind === 'note');
  const recordings = items.filter((item) => item.kind === 'recording');
  const classNotes = items.filter((item) => item.kind === 'class_note');
  const done = () => setEditing(null);
  const show = (next: Kind) => kind === 'all' || kind === next;

  // A note opens in place as its own page (canvas T-ContentItem): the class
  // content steps aside until it is saved or closed.
  if (editing?.kind === 'note')
    return (
      <TeacherNoteEditor
        key={editing.item?.id ?? 'new'}
        target={target}
        item={editing.item}
        className={className(subject)}
        onDone={done}
      />
    );

  const editor =
    editing === null ? null : editing.kind === 'recording' ? (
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
    ) : null;

  return (
    <View className="gap-3">
      <ClassBanner subject={subject} />
      {canPost ? (
        <Card tone="info" padded={false} className="flex-row items-center gap-2.5 px-3.5 py-2.5">
          <Icon icon={UserCheck} size={20} tone="accent2" />
          <Text variant="small" className="flex-1">
            {t('content.teacher.shared')}
          </Text>
        </Card>
      ) : null}
      {library ? (
        <Card tone="info" padded={false} className="flex-row items-center gap-2.5 px-3.5 py-2.5">
          <Icon icon={Eye} size={20} tone="accent2" />
          <Text variant="small" className="flex-1">
            {t('content.teacher.readOnly')}
          </Text>
        </Card>
      ) : null}
      <ChoiceChips
        label={t('content.show')}
        oneLine
        options={[
          { value: 'all' as const, label: t('content.teacher.all') },
          { value: 'notes' as const, label: t('content.teacher.notes') },
          { value: 'recordings' as const, label: t('content.teacher.recordings') },
          ...(library
            ? []
            : [
                { value: 'classNotes' as const, label: t('content.teacher.classNotes') },
                { value: 'assignments' as const, label: t('content.teacher.assignments') },
                ...(quizzesOn
                  ? [{ value: 'quizzes' as const, label: t('content.teacher.quizzes') }]
                  : []),
                ...(doubtsOn
                  ? [{ value: 'doubts' as const, label: t('content.teacher.doubts') }]
                  : []),
              ]),
        ]}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setEditing(null);
        }}
      />
      {editor}
      {kind === 'assignments' ? (
        <AssignmentsTab section="teacher" target={target} canPost={canPost} />
      ) : kind === 'quizzes' ? (
        <QuizzesTab section="teacher" target={target} canPost={canPost} />
      ) : kind === 'doubts' ? (
        <DoubtsTab section="teacher" target={target} readOnly={false} />
      ) : (
        <QueryView
          pending={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
        >
          {show('notes') ? (
            <Group
              title={t('content.teacher.notes')}
              addLabel={canPost ? t('content.note.add') : undefined}
              onAdd={() => setEditing({ kind: 'note', item: null })}
              empty={notes.length === 0}
            >
              <Card padded={false}>
                {notes.map((item, index) => (
                  <NoteRow
                    key={item.id}
                    item={item}
                    me={me}
                    divider={index > 0}
                    onEdit={() => setEditing({ kind: 'note', item })}
                  />
                ))}
              </Card>
            </Group>
          ) : null}
          {show('recordings') ? (
            <Group
              title={t('content.teacher.recordingsTitle')}
              addLabel={canPost ? t('content.teacher.addLink') : undefined}
              onAdd={() => setEditing({ kind: 'recording', item: null })}
              empty={recordings.length === 0}
            >
              {recordings.map((item) => (
                <VideoCard
                  key={item.id}
                  item={item}
                  me={me}
                  onEdit={() => setEditing({ kind: 'recording', item })}
                />
              ))}
            </Group>
          ) : null}
          {show('classNotes') && !library ? (
            <Group title={t('content.teacher.classNotes')} empty={classNotes.length === 0}>
              <Card padded={false}>
                {classNotes.map((item, index) => (
                  <ClassNoteRow
                    key={item.id}
                    item={item}
                    me={me}
                    divider={index > 0}
                    onEdit={() => setEditing({ kind: 'class_note', item })}
                  />
                ))}
              </Card>
            </Group>
          ) : null}
          {kind === 'all' && !library ? (
            <>
              <Eyebrow title={t('content.teacher.tasks')} />
              <Card padded={false}>
                <ListItem
                  icon={ClipboardCheck}
                  iconTone="b"
                  title={
                    canPost
                      ? t('content.teacher.newAssignment')
                      : t('content.tabs.assignments', { count: subject.assignments })
                  }
                  subtitle={t('content.teacher.assignmentsSub', { count: subject.assignments })}
                  onPress={() => setKind('assignments')}
                />
                {quizzesOn ? (
                  <ListItem
                    divider
                    icon={CircleHelp}
                    iconTone="p"
                    title={canPost ? t('content.teacher.newQuiz') : t('content.tabs.quizzes')}
                    subtitle={t('content.teacher.quizzesSub')}
                    onPress={() => setKind('quizzes')}
                  />
                ) : null}
                {doubtsOn ? (
                  <ListItem
                    divider
                    icon={MessageCircleQuestion}
                    iconTone="y"
                    title={t('content.tabs.doubts')}
                    subtitle={t('content.teacher.doubtsSub')}
                    onPress={() => setKind('doubts')}
                  />
                ) : null}
              </Card>
            </>
          ) : null}
        </QueryView>
      )}
    </View>
  );
}

/**
 * Canvas .banner on a class page: the subject colour, a big faint picture,
 * the class name 20/26 bold and a line under it.
 */
export function ClassBanner({ subject }: { subject: ContentSubject }) {
  const { t } = useTranslation();
  const Glyph = SUBJECT_GLYPH[subjectKind(subject.subjectName)];
  return (
    <View
      accessibilityRole="header"
      className="min-h-24 justify-end overflow-hidden rounded-3xl p-4.5"
      style={{ backgroundColor: subjectColour(subject.subjectName) }}
    >
      <View pointerEvents="none" aria-hidden className="absolute -right-4 -top-6 opacity-20">
        <Glyph size={140} color={SUBJECT_INK} strokeWidth={1.5} />
      </View>
      <RNText className="font-bold text-title" style={{ color: SUBJECT_INK }}>
        {className(subject)}
      </RNText>
      <RNText className="font-sans text-small opacity-90" style={{ color: SUBJECT_INK }}>
        {contentCounts(t, {
          notes: subject.notes,
          recordings: subject.recordings,
          assignments: subject.assignments,
        })}
      </RNText>
    </View>
  );
}

/** Canvas .sec + group: an eyebrow, "+ Add …" and the items or a dashed "Nothing here yet". */
function Group({
  title,
  addLabel,
  onAdd,
  empty,
  children,
}: {
  title: string;
  addLabel?: string;
  onAdd?: () => void;
  empty: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-3">
      <View className="mx-0.5 mt-1.5 flex-row items-center justify-between">
        <Text accessibilityRole="header" variant="eyebrow" tone="muted">
          {title}
        </Text>
        {addLabel && onAdd ? <LinkText label={`+ ${addLabel}`} onPress={onAdd} /> : null}
      </View>
      {empty ? (
        addLabel && onAdd ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            onPress={onAdd}
            className="flex-row items-center gap-3 rounded-card border border-dashed border-strong p-3.5 hover:bg-subtle active:bg-subtle"
          >
            <IconTile icon={Plus} tone="n" />
            <View className="flex-1">
              <Text variant="bodyStrong">{t('content.teacher.nothingHere')}</Text>
              <Text variant="small" tone="muted">
                {t('content.teacher.tapTo', { action: addLabel.toLowerCase() })}
              </Text>
            </View>
          </Pressable>
        ) : (
          <Text variant="small" tone="muted" className="mx-0.5">
            {t('content.teacher.nothingHere')}
          </Text>
        )
      ) : (
        children
      )}
    </View>
  );
}

/** "You" for the teacher's own items, else the author (canvas .st mut / info). */
function ByLabel({ name, me }: { name: string; me: string }) {
  const { t } = useTranslation();
  const mine = name === me;
  return (
    <Text variant="label" tone={mine ? 'muted' : 'info'} numberOfLines={1}>
      {mine ? t('content.teacher.you') : name}
    </Text>
  );
}

function EditButton({ item, onEdit }: { item: ContentItem; onEdit: () => void }) {
  const { t } = useTranslation();
  if (!item.canEdit) return null;
  return (
    <IconButton
      icon={Pencil}
      accessibilityLabel={t('content.editItem', {
        title: item.title ?? t('content.classNote.title'),
      })}
      onPress={onEdit}
    />
  );
}

function NoteRow({
  item,
  me,
  divider,
  onEdit,
}: {
  item: ContentItem;
  me: string;
  divider: boolean;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <View className={divider ? 'border-t border-default' : undefined}>
      <View className="flex-row items-center pr-2">
        <View className="min-w-0 flex-1">
          <ListItem
            icon={FileText}
            iconTone="y"
            title={item.title ?? ''}
            subtitle={[formatDate(istDate(item.createdAt)), formatBytes(item.fileSize ?? 0)].join(
              ' · ',
            )}
            right={<ByLabel name={item.authorName} me={me} />}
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
        <Text variant="small" tone="secondary" className="px-4 pb-3">
          {item.body}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Canvas recording card: a dark 16:9-ish band with the red play tile, then
 * the title and when it was added; plays inside the app.
 */
function VideoCard({ item, me, onEdit }: { item: ContentItem; me: string; onEdit: () => void }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  return (
    <Card padded={false}>
      {playing && item.youtubeId ? (
        <RecordingPlayer videoId={item.youtubeId} title={item.title ?? ''} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.title ?? ''}
          accessibilityHint={t('content.recording.play')}
          onPress={() => setPlaying(true)}
          className="h-24 items-center justify-center bg-ink"
        >
          <View className="h-13 w-13 items-center justify-center rounded-xl bg-error">
            <Icon icon={Play} size={24} tone="onInk" />
          </View>
        </Pressable>
      )}
      <View className="flex-row items-center gap-2.5 px-3.5 py-3">
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong" className="font-bold" numberOfLines={1}>
            {item.title ?? ''}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {item.lectureStartsAt
              ? t('content.recording.ofLecture', {
                  date: formatDate(istDate(item.lectureStartsAt)),
                  time: formatIstTime(item.lectureStartsAt),
                })
              : formatDate(istDate(item.createdAt))}
          </Text>
        </View>
        <ByLabel name={item.authorName} me={me} />
        {playing ? (
          <Button
            label={t('content.teacher.close')}
            size="sm"
            variant="secondary"
            onPress={() => setPlaying(false)}
          />
        ) : null}
        <EditButton item={item} onEdit={onEdit} />
      </View>
    </Card>
  );
}

function ClassNoteRow({
  item,
  me,
  divider,
  onEdit,
}: {
  item: ContentItem;
  me: string;
  divider: boolean;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className={divider ? 'border-t border-default' : undefined}>
      <View className="flex-row items-center pr-2">
        <View className="min-w-0 flex-1">
          <ListItem
            icon={PenLine}
            iconTone="g"
            title={
              item.lectureStartsAt
                ? t('content.classNote.lecture', {
                    date: formatDate(istDate(item.lectureStartsAt)),
                    time: formatIstTime(item.lectureStartsAt),
                  })
                : t('content.classNote.title')
            }
            subtitle={item.body ?? undefined}
            right={<ByLabel name={item.authorName} me={me} />}
          />
        </View>
        <EditButton item={item} onEdit={onEdit} />
      </View>
      {item.fileId ? (
        <View className="px-4 pb-3">
          <FileViewer fileId={item.fileId} label={t('content.classNote.photo')} />
        </View>
      ) : null}
    </View>
  );
}
