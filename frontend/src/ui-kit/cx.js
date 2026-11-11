/** Joins class names, skipping empty values: cx('a', isOn && 'b'). */
export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}
