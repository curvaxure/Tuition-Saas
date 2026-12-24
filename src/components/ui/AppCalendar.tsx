import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, type ComponentProps } from 'react';
import { Calendar } from 'react-native-calendars';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';

type CalendarProps = ComponentProps<typeof Calendar>;

/**
 * The month calendar from react-native-calendars, dressed in the app's
 * colours and fonts (light and dark). Weeks start on Monday. Used by the
 * date picker and the timetable month view.
 */
export function AppCalendar(props: CalendarProps) {
  const { colors } = useTheme();
  const theme = useMemo<CalendarProps['theme']>(
    () => ({
      calendarBackground: 'transparent',
      backgroundColor: 'transparent',
      textSectionTitleColor: colors['--text-muted'],
      dayTextColor: colors['--text-primary'],
      textDisabledColor: colors['--text-muted'],
      todayTextColor: colors['--accent-primary-text'],
      selectedDayBackgroundColor: colors['--accent-primary'],
      selectedDayTextColor: colors['--text-on-accent'],
      monthTextColor: colors['--text-primary'],
      arrowColor: colors['--text-secondary'],
      dotColor: colors['--accent-secondary'],
      selectedDotColor: colors['--text-on-accent'],
      textDayFontFamily: 'Inter_400Regular',
      textMonthFontFamily: 'Inter_600SemiBold',
      textDayHeaderFontFamily: 'Inter_500Medium',
      textDayFontSize: 15,
      textMonthFontSize: 17,
      textDayHeaderFontSize: 12,
    }),
    [colors],
  );
  return (
    <Calendar
      firstDay={1}
      enableSwipeMonths
      renderArrow={(direction) => (
        <Icon icon={direction === 'left' ? ChevronLeft : ChevronRight} tone="secondary" />
      )}
      {...props}
      theme={{ ...theme, ...props.theme }}
    />
  );
}
