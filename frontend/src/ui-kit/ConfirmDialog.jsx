import { Button } from './Button';
import { Dialog } from './Dialog';

/**
 * Asks before a destructive action, e.g. a delete.
 * @param {boolean} open
 * @param {string} title
 * @param {string} message
 * @param {string} [confirmLabel]
 * @param {() => void} onConfirm
 * @param {() => void} onCancel
 */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      variant="danger"
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-frost">{message}</p>
    </Dialog>
  );
}
