import { useState } from 'react';
import { TextField } from './TextField';

/**
 * TextField for passwords, with a Show/Hide button.
 * Takes the same props as TextField.
 */
export function PasswordField(props) {
  const [shown, setShown] = useState(false);

  const toggle = (
    <button
      type="button"
      onClick={() => setShown((s) => !s)}
      aria-pressed={shown}
      aria-label={shown ? 'Hide password' : 'Show password'}
      className="cursor-pointer px-2 py-1 font-display text-sm text-system hover:text-frost active:opacity-70 focus-visible:outline-2 focus-visible:outline-gold"
    >
      {shown ? 'Hide' : 'Show'}
    </button>
  );

  return <TextField {...props} type={shown ? 'text' : 'password'} end={toggle} />;
}
