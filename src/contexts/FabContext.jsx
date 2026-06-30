import { createContext, useContext, useState, useCallback, useEffect } from 'react';

const FabContext = createContext(null);

export function FabProvider({ children }) {
  const [onClick, setOnClick] = useState(null);

  const registerFab = useCallback((fn) => {
    setOnClick(fn ? () => fn : null);
  }, []);

  return (
    <FabContext.Provider value={{ onClick, registerFab }}>
      {children}
    </FabContext.Provider>
  );
}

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
