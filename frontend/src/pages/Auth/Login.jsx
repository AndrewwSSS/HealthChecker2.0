import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { Alert, Button, PasswordField, Screen, TextField, TextLink, Window } from '../../ui-kit';
import { usePageTitle } from '../../utils/usePageTitle';

export default function Login() {
  usePageTitle('Log in');
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.username.trim() || !form.password) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true);
    try {
      await login(form.username, form.password);
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.response?.data?.non_field_errors?.[0] ||
        'Invalid credentials.'
      );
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
        title="A player has been detected"
        description="Log in to open your status window."
        headingLevel={1}
        centered
        footer={<>New player? <TextLink to="/register">Create an account</TextLink></>}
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
          <PasswordField
            label="Password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            autoComplete="current-password"
            maxLength={128}
          />
          <Button type="submit" disabled={loading} className="mt-2 w-full">
            {loading ? 'Logging in…' : 'Log in'}
          </Button>
          {/* Shown just above the window, so the window doesn't grow and the fields don't
              move (password manager icons are placed over the fields and don't follow them). */}
          {error && <Alert className="absolute inset-x-0 bottom-full mb-5">{error}</Alert>}
        </form>
      </Window>
      </div>
    </Screen>
  );
}
