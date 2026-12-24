import { fireEvent, render, screen } from '@testing-library/react-native';

import { PasswordField } from '../PasswordField';

describe('PasswordField', () => {
  it('hides the password until shown', async () => {
    await render(<PasswordField label="Password" />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveProp('secureTextEntry', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', false);
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();
  });
});
