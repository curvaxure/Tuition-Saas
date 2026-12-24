import { zodResolver } from '@hookform/resolvers/zod';
import { DoorOpen } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Card, EmptyState, ListItem, useToast } from '@/components/ui';
import type { Room } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import { useRooms, useSaveRoom } from './queries';
import { roomSchema, type RoomForm } from './schema';

/** Rooms of one branch, with seats (the timetable warns about full rooms). */
export function RoomsSection({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const rooms = useRooms(branchId);
  const [editing, setEditing] = useState<Room | 'new' | null>(null);

  return (
    <View className="gap-3">
      <SectionHeader
        title={t('setup.rooms.title')}
        actionLabel={editing ? undefined : t('setup.rooms.add')}
        onAction={() => setEditing('new')}
      />
      {editing ? (
        <RoomEditor
          key={editing === 'new' ? 'new' : editing.id}
          branchId={branchId}
          room={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <QueryView
        pending={rooms.isPending}
        error={rooms.isError}
        onRetry={() => void rooms.refetch()}
      >
        {rooms.data?.length ? (
          <Card padded={false}>
            {rooms.data.map((room) => (
              <ListItem
                key={room.id}
                icon={DoorOpen}
                title={room.name}
                subtitle={[
                  t('setup.rooms.capacityValue', { count: room.capacity }),
                  room.isActive ? null : t('setup.inactive'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() => setEditing(room)}
              />
            ))}
          </Card>
        ) : (
          <EmptyState icon={DoorOpen} message={t('setup.rooms.empty')} />
        )}
      </QueryView>
    </View>
  );
}

function RoomEditor({
  branchId,
  room,
  onDone,
}: {
  branchId: string;
  room: Room | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveRoom(branchId);
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<RoomForm, unknown, z.output<typeof roomSchema>>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      name: room?.name ?? '',
      capacity: room ? String(room.capacity) : '',
      isActive: room?.isActive ?? true,
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: room?.id ?? null, input: values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t(room ? 'setup.rooms.edit' : 'setup.rooms.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField control={control} name="name" label={t('setup.rooms.name')} />
      <FormTextField
        control={control}
        name="capacity"
        label={t('setup.rooms.capacity')}
        keyboardType="number-pad"
        maxLength={4}
      />
      {room ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
    </EditorCard>
  );
}
