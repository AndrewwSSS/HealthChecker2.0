/**
 * Error text under a field. The field points to it with aria-describedby.
 * Shared by TextField, TextArea and Select (not exported).
 */
export function FieldError({ id, children }) {
  if (!children) return null;
  // relative keeps the text above the shadow of the focused field.
  return (
    <p id={id} className="relative text-sm text-danger">
      {children}
    </p>
  );
}
