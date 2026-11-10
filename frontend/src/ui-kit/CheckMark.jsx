/**
 * The visible box of a check box. Put it right after the real <input class="peer sr-only">,
 * which stays hidden but focusable. Shared by Checkbox and CheckboxList (not exported).
 * The outer span is one text line tall (1lh), so the box is centered on the first line of
 * the label next to it, whatever the font size.
 */
export function CheckMark() {
  return (
    // peer-checked works only on a sibling of the input, so this outer span gets the variants
    // and passes them to the box inside (*: = direct child).
    <span
      aria-hidden="true"
      className={
        'flex h-[1lh] shrink-0 items-center ' +
        'peer-checked:*:border-system peer-checked:*:bg-system/25 peer-checked:*:text-system peer-checked:*:shadow-glow'
      }
    >
      <span className="grid size-4 place-items-center border border-system/55 text-transparent">
        {/* A drawn check, so it sits exactly in the middle (a ✓ character depends on the font). */}
        <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 6.5 5 9l4.5-6" />
        </svg>
      </span>
    </span>
  );
}
