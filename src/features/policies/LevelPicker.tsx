import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { LEVELS, type Level } from '@/lib/staffLevels';

import { SegmentedChoice } from './SegmentedChoice';

/** None / View / Edit / Full for one office staff permission. */
export const LevelPicker = memo(function LevelPicker({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: Level;
  onChange: (value: Level) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <SegmentedChoice<Level>
      label={label}
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={LEVELS.map((level) => ({ value: level, label: t(`policies.levels.${level}`) }))}
    />
  );
});
