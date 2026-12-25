import { createContext, useContext, useEffect, type ReactNode } from 'react';

/**
 * The wizard's "Save and continue" lives outside each step's form (a sticky
 * bar on phones, a row under the card on wide screens). The step that is
 * showing registers its save here; it answers true when the wizard may move
 * on (saved, or nothing to save) and false when the form shows a problem.
 */
type Save = () => Promise<boolean>;

const StepContext = createContext<{ current: Save | null } | null>(null);

export function StepSaveProvider({
  saveRef,
  children,
}: {
  saveRef: { current: Save | null };
  children: ReactNode;
}) {
  return <StepContext.Provider value={saveRef}>{children}</StepContext.Provider>;
}

/** Registers the showing step's save (latest closure wins). */
export function useStepSave(save: Save): void {
  const ref = useContext(StepContext);
  // Re-registered after every render, so the wizard always calls the save
  // that sees the step's latest form values.
  useEffect(() => {
    if (!ref) return;
    ref.current = save;
    return () => {
      ref.current = null;
    };
  });
}
