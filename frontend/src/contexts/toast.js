import { createContext, useContext } from 'react';

// Kept apart from ToastContext.jsx so that file only exports a component (needed for fast refresh).
export const ToastContext = createContext(() => {});

/** Returns toast(text, tone = 'system' | 'danger'): shows a short pop-up message. */
export function useToast() {
  return useContext(ToastContext);
}
