import { render } from '@testing-library/react-native';
import { useEffect } from 'react';

import { useCurrentShellHeader, useShellHeader, useShellHeaderStore } from '../shellHeader';

function Screen({ title }: { title: string }) {
  useShellHeader({ title, back: true, hideTabs: true });
  return null;
}

describe('useShellHeader', () => {
  it('sets the header while the screen is mounted and clears it after', async () => {
    const view = await render(<Screen title="Fees" />);
    expect(useShellHeaderStore.getState().header).toEqual({
      title: 'Fees',
      back: true,
      hideTabs: true,
    });
    await view.rerender(<Screen title="Receipt" />);
    expect(useShellHeaderStore.getState().header?.title).toBe('Receipt');
    await view.unmount();
    expect(useShellHeaderStore.getState().header).toBeNull();
  });

  it('is read by the shell through useCurrentShellHeader', async () => {
    const seen: { title?: string } = {};
    function Reader() {
      const title = useCurrentShellHeader()?.title;
      useEffect(() => {
        seen.title = title;
      }, [title]);
      return null;
    }
    await render(
      <>
        <Screen title="Exams" />
        <Reader />
      </>,
    );
    expect(seen.title).toBe('Exams');
  });
});
