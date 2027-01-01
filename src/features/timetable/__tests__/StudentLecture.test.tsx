import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ToastProvider } from '@/components/ui';
import type { Lecture } from '@/services/timetableApi';

import { StudentLectureScreen } from '../StudentLectureScreen';

const mockGet = jest.fn<Promise<Lecture>, [string]>();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useLocalSearchParams: () => ({ id: 'l1' }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
jest.mock('@/features/policies/useSelfAbsence', () => ({ useSelfAbsence: () => true }));
jest.mock('@/services/timetableApi', () => ({ getLecture: (id: string) => mockGet(id) }));
jest.mock('@/features/content/queries', () => ({
  useContentList: () => ({ data: [], isPending: false, isError: false }),
  useClassNote: () => ({ data: undefined }),
}));

// Starts two hours from now, so the lecture is upcoming in every run.
const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
const lecture: Lecture = {
  id: 'l1',
  seriesId: null,
  batchId: 'b1',
  batchName: '9 Morning',
  subjectId: 's1',
  subjectName: 'Maths',
  teacherId: 't1',
  teacherName: 'Mr Rao',
  roomId: null,
  roomName: null,
  startsAt: start.toISOString(),
  endsAt: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
  meetLink: 'https://meet.google.com/abc-defg-hij',
  status: 'scheduled',
  cancelReason: null,
  isCustom: false,
  onHoliday: false,
  holidayReason: null,
};

async function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <StudentLectureScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('StudentLectureScreen', () => {
  it('shows the teacher, the online room with Join, and the absence button', async () => {
    mockGet.mockResolvedValue(lecture);
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await open();
    expect(await screen.findByText('Maths · 9 Morning')).toBeTruthy();
    expect(screen.getByText('Mr Rao')).toBeTruthy();
    expect(screen.getByText('Opens meet.google.com')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(openUrl).toHaveBeenCalledWith('https://meet.google.com/abc-defg-hij');
    await fireEvent.press(screen.getByRole('button', { name: "I'll be absent" }));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/student/me/leave-new' }),
    );
  });

  it('says why a lecture is cancelled and offers no Join', async () => {
    mockGet.mockResolvedValue({ ...lecture, status: 'cancelled', cancelReason: 'Teacher unwell' });
    await open();
    expect(await screen.findByText('Cancelled: Teacher unwell')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(screen.queryByRole('button', { name: "I'll be absent" })).toBeNull();
  });
});
