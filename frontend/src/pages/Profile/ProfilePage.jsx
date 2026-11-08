import { useState } from 'react';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Alert, Stack, Avatar, Divider, InputAdornment, IconButton
} from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { useAuth } from '../../contexts/AuthContext';
import { sanitizeFormData } from '../../utils/sanitize';

export default function ProfilePage() {
  const { user, updateMe, changePassword } = useAuth();

  const [profileForm, setProfileForm] = useState({
    username: user?.username || '',
    email: user?.email || '',
    bio: user?.bio || '',
  });
  const [profileAlert, setProfileAlert] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  const [passForm, setPassForm] = useState({
    current_password: '', new_password: '', confirm_password: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [passAlert, setPassAlert] = useState('');
  const [passSaving, setPassSaving] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileAlert('');
    if (!profileForm.username.trim()) {
      setProfileAlert('error:Username is required.');
      return;
    }
    const safe = sanitizeFormData({
      username: profileForm.username,
      email: profileForm.email,
      bio: profileForm.bio,
    });
    setProfileSaving(true);
    try {
      await updateMe(safe);
      setProfileAlert('success:Profile updated successfully.');
    } catch (err) {
      const data = err.response?.data;
      setProfileAlert(`error:${data ? Object.values(data).flat().join(' ') : 'Update failed.'}`);
    } finally {
      setProfileSaving(false);
      setTimeout(() => setProfileAlert(''), 4000);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPassAlert('');
    if (!passForm.current_password || !passForm.new_password) {
      setPassAlert('error:Please fill in all fields.');
      return;
    }
    if (passForm.new_password !== passForm.confirm_password) {
      setPassAlert('error:New passwords do not match.');
      return;
    }
    if (passForm.new_password.length < 8) {
      setPassAlert('error:Password must be at least 8 characters.');
      return;
    }

    const safe = sanitizeFormData({
      current_password: passForm.current_password,
      new_password: passForm.new_password,
    });

    setPassSaving(true);
    try {
      await changePassword(safe);
      setPassAlert('success:Password changed successfully.');
      setPassForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      const data = err.response?.data;
      setPassAlert(`error:${data ? Object.values(data).flat().join(' ') : 'Password change failed.'}`);
    } finally {
      setPassSaving(false);
      setTimeout(() => setPassAlert(''), 4000);
    }
  };

  const parseAlert = (a) => {
    if (!a) return null;
    const [type, ...rest] = a.split(':');
    return { type, msg: rest.join(':') };
  };

  const pA = parseAlert(profileAlert);
  const pwA = parseAlert(passAlert);

  return (
    <Box maxWidth={600} mx="auto">
      <Typography variant="h5" fontWeight={700} mb={3}>Profile</Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box display="flex" alignItems="center" gap={2} mb={3}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 56, height: 56, fontSize: 24 }}>
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </Avatar>
            <Box>
              <Typography variant="h6" fontWeight={600}>{user?.username}</Typography>
              <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
            </Box>
          </Box>

          <Divider sx={{ mb: 3 }} />

          {pA && <Alert severity={pA.type} sx={{ mb: 2 }}>{pA.msg}</Alert>}

          <Box component="form" onSubmit={handleProfileSave} noValidate>
            <Stack spacing={2}>
              <TextField
                label="Username"
                value={profileForm.username}
                onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))}
                required
                inputProps={{ maxLength: 150 }}
              />
              <TextField
                label="Email"
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                inputProps={{ maxLength: 254 }}
              />
              <TextField
                label="Bio"
                value={profileForm.bio}
                onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                multiline
                rows={3}
                inputProps={{ maxLength: 500 }}
              />
              <Button type="submit" variant="contained" disabled={profileSaving} sx={{ alignSelf: 'flex-start' }}>
                {profileSaving ? 'Saving…' : 'Save Profile'}
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={600} mb={2}>Change Password</Typography>

          {pwA && <Alert severity={pwA.type} sx={{ mb: 2 }}>{pwA.msg}</Alert>}

          <Box component="form" onSubmit={handlePasswordChange} noValidate>
            <Stack spacing={2}>
              <TextField
                label="Current Password"
                type={showPass ? 'text' : 'password'}
                value={passForm.current_password}
                onChange={(e) => setPassForm((p) => ({ ...p, current_password: e.target.value }))}
                required
                autoComplete="current-password"
                inputProps={{ maxLength: 128 }}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPass(!showPass)} edge="end" aria-label="toggle password visibility">
                        {showPass ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                label="New Password"
                type={showPass ? 'text' : 'password'}
                value={passForm.new_password}
                onChange={(e) => setPassForm((p) => ({ ...p, new_password: e.target.value }))}
                required
                autoComplete="new-password"
                inputProps={{ maxLength: 128 }}
              />
              <TextField
                label="Confirm New Password"
                type={showPass ? 'text' : 'password'}
                value={passForm.confirm_password}
                onChange={(e) => setPassForm((p) => ({ ...p, confirm_password: e.target.value }))}
                required
                autoComplete="new-password"
                inputProps={{ maxLength: 128 }}
              />
              <Button type="submit" variant="contained" color="secondary" disabled={passSaving} sx={{ alignSelf: 'flex-start' }}>
                {passSaving ? 'Changing…' : 'Change Password'}
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
