import { router } from 'expo-router';
import { ClipboardList } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Card, Heading, ListItem } from '@/components/ui';

import { useToGrade } from './queries';

/** Teacher's Today: answers waiting for a grade, per assignment. Hidden when none. */
export function ToGradeCard() {
  const { t } = useTranslation();
  const toGrade = useToGrade(true);
  const rows = toGrade.data ?? [];
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, row) => sum + row.waiting, 0);
  return (
    <View className="w-full max-w-reading gap-3">
      <Heading variant="heading">{t('assignments.toGrade', { count: total })}</Heading>
      <Card padded={false} className="gap-0">
        {rows.map((row, index) => (
          <ListItem
            key={row.assignmentId}
            icon={ClipboardList}
            title={row.title}
            subtitle={`${row.subjectName} · ${row.batchName}`}
            right={<Badge count={row.waiting} />}
            onPress={() =>
              router.push({
                pathname: '/teacher/classes/assignment/[id]',
                params: { id: row.assignmentId },
              } as never)
            }
            className={index < rows.length - 1 ? 'border-b border-default' : undefined}
          />
        ))}
      </Card>
    </View>
  );
}
