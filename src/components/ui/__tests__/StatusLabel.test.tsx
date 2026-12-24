import { render, screen } from '@testing-library/react-native';

import { StatusLabel } from '../StatusLabel';
import { STATUS_STYLES, type Status } from '../statusStyles';

describe('STATUS_STYLES', () => {
  it('matches the ui-context colour table', async () => {
    const toneOf = (s: Status) => STATUS_STYLES[s].tone;
    expect(['present', 'paid', 'approved', 'marked'].map((s) => toneOf(s as Status))).toEqual(
      Array(4).fill('success'),
    );
    expect(['absent', 'rejected', 'needsSubstitute'].map((s) => toneOf(s as Status))).toEqual(
      Array(3).fill('error'),
    );
    expect(['late', 'pending', 'notYet', 'notSubmitted'].map((s) => toneOf(s as Status))).toEqual(
      Array(4).fill('warning'),
    );
    expect(['onLeave', 'cancelled'].map((s) => toneOf(s as Status))).toEqual(
      Array(2).fill('muted'),
    );
    expect(toneOf('upcoming')).toBe('info');
  });

  it('never shows a fee as red', async () => {
    expect(STATUS_STYLES.pending.tone).not.toBe('error');
    expect(STATUS_STYLES.upcoming.tone).not.toBe('error');
  });
});

describe('StatusLabel', () => {
  it('shows the word for the status', async () => {
    await render(<StatusLabel status="onLeave" />);
    expect(await screen.findByText('On leave')).toBeTruthy();
  });

  it('accepts a custom word', async () => {
    await render(<StatusLabel status="marked" label="Graded 18/20" />);
    expect(await screen.findByText('Graded 18/20')).toBeTruthy();
  });
});
