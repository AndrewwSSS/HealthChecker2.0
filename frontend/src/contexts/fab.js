import { createContext, useContext, useEffect } from 'react';

// Kept apart from FabContext.jsx so that file only exports a component (needed for fast refresh).
export const FabContext = createContext(null);

export function useFab(fn) {
  const { registerFab } = useContext(FabContext);
  useEffect(() => {
    registerFab(fn);
    return () => registerFab(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function useFabContext() {
  return useContext(FabContext);
}
