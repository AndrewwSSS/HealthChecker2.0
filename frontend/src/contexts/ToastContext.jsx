import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastStack } from '../ui-kit';
import { ToastContext } from './toast';

// Errors stay longer: they take more time to read. A 'system' message waits for its result.
const SHOW_MS = { success: 3500, danger: 7000 };
const LEAVE_MS = 200; // time for the fade-out before removal
const MAX_TOASTS = 3;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Map()); // the next step (hide or remove) of each toast, by id

  // Clears every timer when the app unmounts.
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((t) => clearTimeout(t));
  }, []);

  const later = useCallback((id, fn, ms) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => { timers.current.delete(id); fn(); }, ms));
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    later(id, () => setToasts((list) => list.filter((t) => t.id !== id)), LEAVE_MS);
  }, [later]);

  const toast = useCallback((text, tone = 'success', key = nextId.current++) => {
    const item = { id: key, text, tone };
    setToasts((list) => (
      list.some((t) => t.id === key)
        ? list.map((t) => (t.id === key ? item : t))
        : [...list, item].slice(-MAX_TOASTS)
    ));
    clearTimeout(timers.current.get(key));
    if (SHOW_MS[tone]) later(key, () => dismiss(key), SHOW_MS[tone]);
  }, [later, dismiss]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
