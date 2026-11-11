import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/auth';
import { apiErrorMessage } from '../../utils/apiErrors';
import { Alert, Button, PageTitle, PasswordField, TextArea, TextField, Window } from '../../ui-kit';

const EMPTY_PASSWORDS = { current_password: '', new_password: '', confirm_password: '' };

// A message under a form: errors stay until the next try, success hides after 3 s.
function useNotice() {
  const [notice, setNotice] = useState(null); // { text, tone }
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (text, tone = 'danger') => {
    clearTimeout(timer.current);
    setNotice(text ? { text, tone } : null);
    if (text && tone === 'system') timer.current = setTimeout(() => setNotice(null), 3000);
  };

  return [notice, show];
}

export default function ProfilePage() {
  // The context sanitizes the data before it calls the API.
  const { user, updateMe, changePassword } = useAuth();

  const [profile, setProfile] = useState({
    username: user?.username || '',
    email: user?.email || '',
    bio: user?.bio || '',
  });
  const [profileNotice, showProfileNotice] = useNotice();
  const [profileSaving, setProfileSaving] = useState(false);

  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordNotice, showPasswordNotice] = useNotice();
  const [passwordSaving, setPasswordSaving] = useState(false);

  const setProfileField = (name) => (e) => setProfile((p) => ({ ...p, [name]: e.target.value }));
  const setPasswordField = (name) => (e) => setPasswords((p) => ({ ...p, [name]: e.target.value }));

  const handleProfileSave = async (e) => {
    e.preventDefault();
    showProfileNotice(null);
    if (!profile.username.trim() || !profile.email.trim()) {
      showProfileNotice('Username and email are required.');
      return;
    }

    setProfileSaving(true);
    try {
      await updateMe({ username: profile.username, email: profile.email, bio: profile.bio });
      showProfileNotice('Profile saved.', 'system');
    } catch (err) {
      showProfileNotice(apiErrorMessage(err, 'Could not save the profile. Please try again.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    showPasswordNotice(null);
    if (!passwords.current_password || !passwords.new_password) {
      showPasswordNotice('Please fill in all fields.');
      return;
    }
    if (passwords.new_password !== passwords.confirm_password) {
      showPasswordNotice('New passwords do not match.');
      return;
    }
    if (passwords.new_password.length < 8) {
      showPasswordNotice('Password must be at least 8 characters.');
      return;
    }

    setPasswordSaving(true);
    try {
      await changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      setPasswords(EMPTY_PASSWORDS);
      showPasswordNotice('Password changed. Other devices have been logged out.', 'system');
    } catch (err) {
      showPasswordNotice(apiErrorMessage(err, 'Could not change the password. Please try again.'));
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-7">
      <PageTitle title="Profile" description="Your account details and password." />

      <Window title={user?.username} description={user?.email}>
        <form onSubmit={handleProfileSave} noValidate className="grid gap-4">
          <TextField
            label="Username"
            value={profile.username}
            onChange={setProfileField('username')}
            required
            autoComplete="username"
            maxLength={20}
          />
          <TextField
            label="Email"
            type="email"
            value={profile.email}
            onChange={setProfileField('email')}
            required
            autoComplete="email"
            maxLength={254}
          />
          <TextArea label="Bio" value={profile.bio} onChange={setProfileField('bio')} maxLength={500} />
          {profileNotice && <Alert tone={profileNotice.tone}>{profileNotice.text}</Alert>}
          <div>
            <Button type="submit" disabled={profileSaving}>
              {profileSaving ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </Window>

      <Window title="Change password">
        <form onSubmit={handlePasswordChange} noValidate className="grid gap-4">
          <PasswordField
            label="Current password"
            value={passwords.current_password}
            onChange={setPasswordField('current_password')}
            required
            autoComplete="current-password"
            maxLength={128}
          />
          <PasswordField
            label="New password"
            value={passwords.new_password}
            onChange={setPasswordField('new_password')}
            required
            autoComplete="new-password"
            maxLength={128}
          />
          <PasswordField
            label="Confirm new password"
            value={passwords.confirm_password}
            onChange={setPasswordField('confirm_password')}
            required
            autoComplete="new-password"
            maxLength={128}
          />
          {passwordNotice && <Alert tone={passwordNotice.tone}>{passwordNotice.text}</Alert>}
          <div>
            <Button type="submit" disabled={passwordSaving}>
              {passwordSaving ? 'Changing…' : 'Change password'}
            </Button>
          </div>
        </form>
      </Window>
    </div>
  );
}
