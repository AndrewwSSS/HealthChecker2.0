import api from './client';

export const authApi = {
  login: (username, password) =>
    // withCredentials: lets the browser store the refresh token cookie.
    api.post('/api/v1/token/', { username, password }, { withCredentials: true }),

  // Ends the session on the server: the refresh token stops working and the cookie is deleted.
  logout: () =>
    api.post('/api/v1/token/logout/', null, { withCredentials: true }),

  register: (data) =>
    api.post('/api/v1/users/create/', data),

  getMe: () =>
    api.get('/api/v1/me/'),

  updateMe: (data) =>
    api.post('/api/v1/me/update/', data),

  // Ends all other sessions; the response starts a new one for this tab
  // (access token in the body, refresh token cookie, hence withCredentials).
  changePassword: (data) =>
    api.post('/api/v1/me/change_password', data, { withCredentials: true }),
};
