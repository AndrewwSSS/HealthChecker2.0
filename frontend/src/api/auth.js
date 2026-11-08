import api from './client';

export const authApi = {
  login: (username, password) =>
    api.post('/api/v1/token/', { username, password }),

  refresh: (refresh) =>
    api.post('/api/v1/token/refresh/', { refresh }),

  register: (data) =>
    api.post('/api/v1/users/create/', data),

  getMe: () =>
    api.get('/api/v1/me/'),

  updateMe: (data) =>
    api.post('/api/v1/me/update/', data),

  changePassword: (data) =>
    api.post('/api/v1/me/change_password', data),
};
