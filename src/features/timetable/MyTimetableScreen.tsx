import { router } from 'expo-router';

import { PageBody } from '@/components/editor';
import { useSession } from '@/features/auth/SessionProvider';

import { TimetableWeek } from './TimetableWeek';

/**
 * A student's timetable (their batch) or a teacher's (their own lectures,
 * with the batch on each card). Tapping a lecture opens its detail.
 */
export function MyTimetableScreen({ section }: { section: 'student' | 'teacher' }) {
  const { state } = useSession();
  const userId = state.status === 'signedIn' ? state.user.userId : '';
  const teacher = section === 'teacher';
  return (
    <PageBody>
      <TimetableWeek
        filter={teacher ? { teacherId: userId } : {}}
        showBatch={teacher}
        onPressLecture={(lecture) =>
          router.push({
            pathname: teacher
              ? '/teacher/timetable/lecture/[id]'
              : '/student/timetable/lecture/[id]',
            params: { id: lecture.id },
          })
        }
      />
    </PageBody>
  );
}
