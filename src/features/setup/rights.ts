import { createContext, useContext } from 'react';

/**
 * What the person may do in a setup list (office staff levels, M5): `edit`
 * adds and changes, `full` also deactivates and deletes. SetupScreen sets
 * it from the Setup level (fee plans from Fee changes); the Centre head's
 * own pages (branches, years, catalogue) keep the default, everything.
 */
export interface SetupRights {
  edit: boolean;
  full: boolean;
}

const SetupRightsContext = createContext<SetupRights>({ edit: true, full: true });

export const SetupRightsProvider = SetupRightsContext.Provider;

export function useSetupRights(): SetupRights {
  return useContext(SetupRightsContext);
}
