import { zodResolver } from '@hookform/resolvers/zod';
import { DoorOpen } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { useToast } from '@/components/ui';
import type { Room } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { useSetupRights } from './rights';
import { ManageForm, ManagePage } from './manage';
import { useRooms, useSaveRoom } from './queries';
import { roomSchema, type RoomForm } from './schema';

/** Rooms of one branch, with seats (the timetable warns about full rooms). */
export function RoomsSection({
  branchId,
  nav,
  canEdit = true,
}: {
  branchId: string;
  nav?: ReactNode;
  canEdit?: boolean;
}) {
  const { t } = useTranslation();
  const rooms = useRooms(branchId);
  const save = useSaveRoom(branchId);
  const all = rooms.data ?? [];
  const byId = new Map(all.map((room) => [room.id, room]));
  const seats = (room: Room) => t('setup.rooms.capacityValue', { count: room.capacity });
  const status = (room: Room) => t(room.isActive ? 'setup.active' : 'setup.inactive');

  return (
    <ManagePage
      nav={nav}
      icon={DoorOpen}
      iconTone="n"
      canEdit={canEdit}
      labels={{
        add: t('setup.rooms.add'),
        search: t('setup.rooms.search'),
        count: t('setup.rooms.count', { count: all.length }),
        name: t('setup.rooms.name'),
        pickTitle: t('setup.rooms.pickTitle'),
        pickBody: t('setup.rooms.pickBody'),
        empty: t('setup.rooms.empty'),
        noMatch: t('setup.rooms.noMatch'),
      }}
      columns={[t('setup.rooms.capacity'), t('setup.manage.status')]}
      rows={all.map((room) => ({
        key: room.id,
        title: room.name,
        subtitle: [seats(room), room.isActive ? null : t('setup.inactive')]
          .filter(Boolean)
          .join(' · '),
        cells: [String(room.capacity), status(room)],
      }))}
      pending={rooms.isPending}
      error={rooms.isError}
      onRetry={() => void rooms.refetch()}
      detail={(key) => {
        const room = byId.get(key);
        if (!room) return null;
        return {
          title: room.name,
          subtitle: seats(room),
          fields: [
            { label: t('setup.rooms.name'), value: room.name },
            { label: t('setup.rooms.capacity'), value: String(room.capacity) },
            { label: t('setup.manage.status'), value: status(room) },
          ],
        };
      }}
      form={(key, done) => (
        <RoomEditor
          key={key ?? 'new'}
          branchId={branchId}
          room={key ? (byId.get(key) ?? null) : null}
          onDone={done}
        />
      )}
      danger={(key) => {
        const room = byId.get(key);
        if (!room?.isActive) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: room.name }),
          body: t('setup.manage.makeInactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await save.mutateAsync({
              id: room.id,
              input: { name: room.name, capacity: room.capacity, isActive: false },
            });
          },
        };
      }}
    />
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
  // Making inactive needs the Full level (office staff levels, M5).
  const { full: canDeactivate } = useSetupRights();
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
    <ManageForm
      title={t(room ? 'setup.rooms.edit' : 'setup.rooms.add')}
      saveLabel={t(room ? 'setup.manage.saveChanges' : 'setup.rooms.add')}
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
      {room && canDeactivate ? (
        <FormCheckbox control={control} name="isActive" label={t('setup.active')} />
      ) : null}
    </ManageForm>
  );
}
