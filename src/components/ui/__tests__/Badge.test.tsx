import { render, screen } from '@testing-library/react-native';

import { Badge, badgeText } from '../Badge';

describe('Badge', () => {
  it('caps at 99+', async () => {
    expect(badgeText(7)).toBe('7');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('renders nothing for zero', async () => {
    await render(<Badge count={0} />);
    expect(screen.queryByText('0')).toBeNull();
  });
});
