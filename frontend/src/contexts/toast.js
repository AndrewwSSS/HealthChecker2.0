import { createContext, useContext } from 'react';

// Kept apart from ToastContext.jsx so that file only exports a component (needed for fast refresh).
export const ToastContext = createContext(() => {});

/**
 * Returns toast(text, tone = 'success' | 'danger' | 'system', key): shows a short pop-up message.
 * 'system' is for work in progress and stays until a toast with the same key replaces it.
 */
export function useToast() {
  return useContext(ToastContext);
}
