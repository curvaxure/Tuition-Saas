import { fireEvent, render, screen } from '@testing-library/react-native';

import { FitText, fitSize } from '../FitText';

describe('fitSize (R3L-13)', () => {
  it('keeps the full size when the figure fits', () => {
    expect(fitSize('50%', 125, 34, 13)).toBe(34);
  });

  it('shrinks a long amount to fit a half-width tile on a 360 px phone', () => {
    const size = fitSize('₹24,550.01', 125, 34, 13);
    expect(size).toBeLessThan(34);
    expect(size).toBeGreaterThanOrEqual(13);
  });

  it('never goes below the smallest size (the text wraps instead)', () => {
    expect(fitSize('₹1,23,45,678.90', 40, 34, 13)).toBe(13);
  });
});

describe('FitText', () => {
  it('shows the whole amount with no line limit, smaller once laid out in a narrow box', async () => {
    await render(<FitText maxSize={34}>₹24,550.01</FitText>);
    const text = screen.getByText('₹24,550.01');
    expect(text.props.numberOfLines).toBeUndefined();
    await fireEvent(screen.root!, 'layout', {
      nativeEvent: { layout: { width: 125, height: 40, x: 0, y: 0 } },
    });
    const style = screen.getByText('₹24,550.01').props.style as { fontSize?: number } | undefined;
    expect(style?.fontSize).toBeLessThan(34);
  });
});
