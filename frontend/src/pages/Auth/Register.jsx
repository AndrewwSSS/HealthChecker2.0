import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { Alert, Button, PasswordField, Screen, TextField, TextLink, Window } from '../../ui-kit';

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.username.trim() || !form.email.trim() || !form.password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      await register({ username: form.username, email: form.email, password: form.password });
      navigate('/login');
    } catch (err) {
      // Field errors come as { field: ["message", ...] }. Anything else (e.g. a server
      // crash page as plain text) gets the general message, never the raw response.
      const data = err.response?.data;
      const isFieldErrors = data && typeof data === 'object' && !Array.isArray(data);
      const msgs = isFieldErrors
        ? Object.values(data).flat().filter((m) => typeof m === 'string').join(' ')
        : '';
      setError(msgs || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen centered>
      {/* Equal space above and below: keeps the window centered, and leaves room
          for the error above it on short screens. */}
      <div className="w-full max-w-md py-24">
        <Window
          variant="float"
          tag="Notification"
          title="Create an account"
          description="Start tracking meals, trainings and goals."
          headingLevel={1}
          centered
          footer={<>Already a player? <TextLink to="/login">Log in</TextLink></>}
        >
          <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4">
            <TextField
              label="Username"
              name="username"
              value={form.username}
              onChange={handleChange}
              required
              autoFocus
              autoComplete="username"
              maxLength={150}
            />
            <TextField
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
              maxLength={254}
            />
            <PasswordField
              label="Password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required
              autoComplete="new-password"
              maxLength={128}
            />
            <PasswordField
              label="Confirm password"
              name="confirm"
              value={form.confirm}
              onChange={handleChange}
              required
              autoComplete="new-password"
              maxLength={128}
            />
            <Button type="submit" disabled={loading} className="mt-2 w-full">
              {loading ? 'Creating account…' : 'Create account'}
            </Button>
            {/* Shown just above the window, so the window doesn't grow and the fields
                don't move (password manager icons are placed over the fields). */}
            {error && <Alert className="absolute inset-x-0 bottom-full mb-5">{error}</Alert>}
          </form>
        </Window>
      </div>
    </Screen>
  );
}
