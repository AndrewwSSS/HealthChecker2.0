import { useEffect, useRef } from 'react';
import { Window } from './Window';

/**
 * Modal window for forms and questions, built on the native <dialog>:
 * focus stays inside, Escape closes it, and screen readers treat it as a dialog.
 * @param {boolean} open
 * @param {() => void} onClose Called on Escape and when the dialog closes.
 * @param {string} title
 * @param {'float'|'danger'} [variant]
 * @param {React.ReactNode} [actions] Buttons in the bottom row.
 */
export function Dialog({ open, onClose, title, variant = 'float', actions, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={title}
      className="m-auto w-full max-w-lg overflow-visible bg-transparent px-4 text-frost backdrop:bg-void/75 backdrop:backdrop-blur-sm"
    >
      {open && (
        <Window variant={variant} title={title} headingLevel={2}>
          {children}
          {actions && <div className="mt-6 flex flex-wrap justify-end gap-2">{actions}</div>}
        </Window>
      )}
    </dialog>
  );
}
