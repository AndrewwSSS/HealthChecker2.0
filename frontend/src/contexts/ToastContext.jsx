import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastStack } from '../ui-kit';
import { ToastContext } from './toast';

const SHOW_MS = { system: 3500, danger: 7000 }; // errors stay longer: they take more time to read
const LEAVE_MS = 200; // time for the fade-out before removal
const MAX_TOASTS = 3;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Set());

  // Clears every timer when the app unmounts.
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const later = useCallback((fn, ms) => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    later(() => setToasts((list) => list.filter((t) => t.id !== id)), LEAVE_MS);
  }, [later]);

  const toast = useCallback((text, tone = 'system') => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, text, tone }].slice(-MAX_TOASTS));
    later(() => dismiss(id), SHOW_MS[tone] ?? SHOW_MS.system);
  }, [later, dismiss]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
