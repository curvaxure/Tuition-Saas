import { fireEvent, render, screen } from '@testing-library/react-native';

import { initials } from '../Avatar';
import { Menu } from '../Menu';
import { Select } from '../Select';

describe('initials', () => {
  it.each([
    ['Priya Kulkarni', 'PK'],
    ['aarav', 'A'],
    ['  Rahul  M  Deshmukh ', 'RD'],
    ['', '?'],
  ])('%p → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('Menu', () => {
  it('runs the chosen action and closes', async () => {
    const onClose = jest.fn();
    const onPress = jest.fn();
    await render(
      <Menu
        visible
        onClose={onClose}
        title="Account"
        items={[{ key: 'settings', label: 'Settings', onPress }]}
      />,
    );
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Settings' }));
    expect(onClose).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Select', () => {
  it('shows the current choice and reports a new one', async () => {
    const onChange = jest.fn();
    await render(
      <Select
        label="Academic year"
        value="a"
        onChange={onChange}
        options={[
          { value: 'a', label: '2026-27 (current)' },
          { value: 'b', label: '2025-26' },
        ]}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Academic year: 2026-27 (current)' }));
    expect(screen.getByRole('radio', { name: '2026-27 (current)' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: '2025-26' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
