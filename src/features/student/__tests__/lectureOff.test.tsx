import { render, screen } from '@testing-library/react-native';

import type { Lecture } from '@/services/timetableApi';

import { LectureCard, LectureRow } from '../lectures';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

const lecture: Lecture = {
  id: 'l1',
  seriesId: null,
  batchId: 'b1',
  batchName: '10 CBSE Morning',
  subjectId: 's1',
  subjectName: 'Science',
  teacherId: 't1',
  teacherName: 'Sneha Patil',
  roomId: 'r1',
  roomName: 'Room 1',
  startsAt: '2026-12-25T01:30:00Z',
  endsAt: '2026-12-25T02:30:00Z',
  meetLink: null,
  status: 'scheduled',
  cancelReason: null,
  isCustom: false,
  onHoliday: true,
  holidayReason: 'Christmas',
};
const now = Date.parse('2026-12-31T06:00:00Z');

describe('holiday and cancelled lectures say why (R3L-7)', () => {
  it('week card labels a holiday lecture as a holiday, seen and read', async () => {
    await render(<LectureCard lecture={lecture} now={now} onPress={() => undefined} />);
    expect(screen.getAllByText('Holiday: Christmas').length).toBeGreaterThan(0);
    const card = screen.getByRole('button');
    expect(card.props.accessibilityLabel).toMatch(/Holiday: Christmas$/);
    expect(card.props.accessibilityLabel).not.toMatch(/Cancelled/);
  });

  it('a cancelled lecture says Cancelled', async () => {
    await render(
      <LectureRow
        lecture={{ ...lecture, onHoliday: false, holidayReason: null, status: 'cancelled' }}
        divider={false}
        now={now}
        onPress={() => undefined}
      />,
    );
    expect(screen.getByRole('button').props.accessibilityLabel).toMatch(/Cancelled$/);
  });
});
