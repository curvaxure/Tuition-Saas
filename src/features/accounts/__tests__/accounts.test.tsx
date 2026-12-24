import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import type { AdminPermission } from '@/services/api';

import { PermissionSwitches } from '../PermissionSwitches';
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

function Switches({ initial }: { initial: AdminPermission[] }) {
  const [value, setValue] = useState(initial);
  return <PermissionSwitches value={value} onChange={setValue} />;
}

describe('PermissionSwitches', () => {
  it('a preset sets its switches; changing one makes it custom', async () => {
    await render(<Switches initial={[]} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Front desk' }));
    expect(screen.getByRole('switch', { name: 'Accounts' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Fees' })).not.toBeChecked();
    expect(screen.getByRole('tab', { name: 'Front desk' })).toBeSelected();

    await fireEvent.press(screen.getByRole('switch', { name: 'Fees' }));
    expect(screen.getByRole('switch', { name: 'Fees' })).toBeChecked();
    expect(screen.getByRole('tab', { name: 'Custom' })).toBeSelected();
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
