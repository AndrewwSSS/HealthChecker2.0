import api from './client';

export const metricsApi = {
  listDaily: (params) => api.get('/api/v1/daily-metrics/', { params }),
  getOrCreate: (data) => api.post('/api/v1/daily-metrics/get-or-create', data),
  update: (data) => api.post('/api/v1/daily-metrics/update', data),
  latest: (params) => api.get('/api/v1/daily-metrics/latest/', { params }),
  analytics: (params) =>
    api.get('/api/v1/daily-metrics/analytics/', { params }),

  listMeasurementTypes: (params) => api.get('/api/v1/measurement-types/', { params }),
  createMeasurementType: (data) =>
    api.post('/api/v1/measurement-types/', data),
  updateMeasurementType: (id, data) =>
    api.put(`/api/v1/measurement-types/${id}/`, data),
  deleteMeasurementType: (id) =>
    api.delete(`/api/v1/measurement-types/${id}/`),
};
