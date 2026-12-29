/**
 * Error text under a field. The field points to it with aria-describedby.
 * Shared by TextField, TextArea and Select (not exported).
 */
export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm text-danger">
      {children}
    </p>
  );
}
