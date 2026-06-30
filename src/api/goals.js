import api from './client';

export const goalsApi = {
  list: (params) => api.get('/api/v1/goals/', { params }),
  create: (data) => api.post('/api/v1/goals/', data),
  statistics: (params) => api.get('/api/v1/goals/statistics/', { params }),
  detail: (goalId) => api.get(`/api/v1/goals/${goalId}/`),
  update: (goalId, data) => api.put(`/api/v1/goals/${goalId}/`, data),
  delete: (goalId) => api.delete(`/api/v1/goals/${goalId}/`),
};
