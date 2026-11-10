import { useState, useCallback } from 'react';
import { FabContext } from './fab';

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
