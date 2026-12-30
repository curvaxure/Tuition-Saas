import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '../Button';

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled or loading', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Button label="Disabled" disabled onPress={onPress} />
        <Button label="Loading" loading onPress={onPress} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Disabled' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Loading' }));
    expect(onPress).not.toHaveBeenCalled();
    const loading = screen.getByRole('button', { name: 'Loading' });
    expect(loading).toBeDisabled();
    expect(loading).toBeBusy();
  });

  it('ignores presses while an async onPress is still running', async () => {
    let finish: () => void = () => undefined;
    const onPress = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await render(<Button label="Save" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('lets a plain onPress fire on every press', async () => {
    const onPress = jest.fn();
    await render(<Button label="Next" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Next' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(2);
  });
});
