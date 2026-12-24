// Wizard step 7 (canvas Onboard st6): the student import, into the first
// branch's batches.
import { useState } from 'react';

import { StudentImport } from '@/features/studentImport/StudentImport';
import { markOnboardingStep, type CentreSetup } from '@/services/onboardingApi';

import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

export function StudentsStep({ setup }: { setup: CentreSetup }) {
  const mark = useSaveStep(() => markOnboardingStep('students'));
  const [imported, setImported] = useState(0);
  useStepSave(async () => {
    if (imported > 0) await mark.mutateAsync(undefined);
    return true;
  });
  return (
    <StudentImport
      branchId={setup.firstBranchId ?? undefined}
      onImported={(count) => setImported((n) => n + count)}
    />
  );
}
