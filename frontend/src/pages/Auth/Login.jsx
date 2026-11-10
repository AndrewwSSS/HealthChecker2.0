import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { Alert, Button, PasswordField, Screen, TextField, TextLink, Window } from '../../ui-kit';

export default function Login() {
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
      <Window
        variant="float"
        tag="Notification"
        title="A player has been detected"
        description="Log in to open your status window."
        headingLevel={1}
        centered
        footer={<>New player? <TextLink to="/register">Create an account</TextLink></>}
        className="w-full max-w-md"
      >
        <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4">
          {error && <Alert>{error}</Alert>}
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
        </form>
      </Window>
    </Screen>
  );
}
