import api from './client';

const multipartConfig = { headers: { 'Content-Type': 'multipart/form-data' } };

export const dishesApi = {
  list: (params) => api.get('/api/v1/dishes/', { params }),
  create: (data) => api.post('/api/v1/dishes/', data, data instanceof FormData ? multipartConfig : {}),
  detail: (id) => api.get(`/api/v1/dishes/${id}/`),
  update: (id, data) => api.put(`/api/v1/dishes/${id}/`, data, data instanceof FormData ? multipartConfig : {}),
  delete: (id) => api.delete(`/api/v1/dishes/${id}/`),
  suggestNutrition: (dishId) =>
    api.post(`/api/v1/dishes/${dishId}/suggest-nutrition/`),
};
