import api from './client';

export const authApi = {
  login: (username, password) =>
    api.post('/api/v1/token/', { username, password }),

  // Ends the session on the server: the refresh token stops working.
  logout: (refresh) =>
    api.post('/api/v1/token/logout/', { refresh }),

  register: (data) =>
    api.post('/api/v1/users/create/', data),

  getMe: () =>
    api.get('/api/v1/me/'),

  updateMe: (data) =>
    api.post('/api/v1/me/update/', data),

  changePassword: (data) =>
    api.post('/api/v1/me/change_password', data),
};
