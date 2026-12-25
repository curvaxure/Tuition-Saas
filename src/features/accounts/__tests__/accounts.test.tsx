import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { StaffLevelsGrid } from '@/features/policies/StaffLevelsGrid';
import {
  noLevels,
  STAFF_PERMISSIONS,
  type StaffLevels,
  type StaffPermission,
} from '@/lib/staffLevels';

import { newAdminSchema, personDetailsSchema } from '../schema';
import { FormUsernameField } from '../UsernameField';

const mockAvailable = jest.fn<Promise<boolean>, [string]>();
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/accountsApi', () => ({
  ...jest.requireActual('@/services/accountsApi'),
  usernameAvailable: (name: string) => mockAvailable(name),
}));

describe('account forms', () => {
  it('accepts empty optional contacts and refuses bad ones', () => {
    expect(
      personDetailsSchema.safeParse({ fullName: 'Asha', contactEmail: '', contactPhone: '' })
        .success,
    ).toBe(true);
    const bad = personDetailsSchema.safeParse({
      fullName: 'Asha',
      contactEmail: 'asha@',
      contactPhone: '12',
    });
    expect(bad.error?.issues.map((i) => i.message)).toEqual([
      'accounts.errors.email',
      'accounts.errors.phone',
    ]);
  });

  it('needs a username in the format and a branch for a new admin', () => {
    const result = newAdminSchema.safeParse({
      fullName: 'Asha',
      contactEmail: '',
      contactPhone: '',
      dateOfBirth: '',
      address: '',
      username: 'a b',
      branchId: '',
      permissions: [],
    });
    expect(result.error?.issues.map((i) => i.message)).toEqual([
      'accounts.errors.usernameFormat',
      'accounts.errors.choose',
    ]);
  });
});

function Levels({ initial }: { initial: StaffLevels }) {
  const [value, setValue] = useState(initial);
  return <StaffLevelsGrid name="Priya" value={value} onChange={setValue} />;
}

/** The level control of one permission (rows follow STAFF_PERMISSIONS). */
function level(permission: StaffPermission, label: string) {
  return screen.getAllByRole('radio', { name: label })[STAFF_PERMISSIONS.indexOf(permission)];
}

describe('StaffLevelsGrid', () => {
  it('a preset sets every level; changing one makes it custom', async () => {
    await render(<Levels initial={noLevels()} />);
    expect(screen.getByRole('tab', { name: 'Custom' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Front desk' }));
    expect(level('fees_record', 'Edit')).toBeChecked();
    expect(level('fees_adjust', 'View')).toBeChecked();
    expect(screen.getByRole('tab', { name: 'Front desk' })).toBeSelected();

    await fireEvent.press(level('fees_adjust', 'Full'));
    expect(level('fees_adjust', 'Full')).toBeChecked();
    expect(screen.getByRole('tab', { name: 'Custom' })).toBeSelected();
    expect(screen.getByText('What Priya can do')).toBeTruthy();
  });
});

function UsernameForm({ current }: { current?: string }) {
  const { control } = useForm({ defaultValues: { username: current ?? '' } });
  return <FormUsernameField control={control} name="username" current={current} />;
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('FormUsernameField', () => {
  beforeEach(() => mockAvailable.mockReset());

  it('says when a username is taken or available', async () => {
    mockAvailable.mockImplementation((name) => Promise.resolve(name !== 'priya.k'));
    await renderWithQuery(<UsernameForm />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'priya.k');
    await waitFor(() => expect(screen.getByText('Already taken, try another.')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByLabelText('Username'), 'priya.k2');
    await waitFor(() => expect(screen.getByText('Available')).toBeOnTheScreen());
  });

  it('does not check the person’s own username or text in the wrong format', async () => {
    await renderWithQuery(<UsernameForm current="Riya.S" />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'riya.s');
    await fireEvent.changeText(screen.getByLabelText('Username'), 'a b');
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(mockAvailable).not.toHaveBeenCalled();
  });
});
