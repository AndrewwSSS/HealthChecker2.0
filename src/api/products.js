import api from './client';

const multipartConfig = { headers: { 'Content-Type': 'multipart/form-data' } };

export const productsApi = {
  list: (params) => api.get('/api/v1/products/', { params }),
  create: (data) => api.post('/api/v1/products/', data, data instanceof FormData ? multipartConfig : {}),
  detail: (id) => api.get(`/api/v1/products/${id}/`),
  update: (id, data) => api.put(`/api/v1/products/${id}/`, data, data instanceof FormData ? multipartConfig : {}),
  delete: (id) => api.delete(`/api/v1/products/${id}/`),
};
