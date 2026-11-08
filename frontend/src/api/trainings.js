import api from './client';

export const trainingsApi = {
  // Exercises
  listExercises: (params) => api.get('/api/v1/exercises/', { params }),
  createExercise: (data) => api.post('/api/v1/exercises/', data),
  updateExercise: (id, data) => api.put(`/api/v1/exercises/${id}/`, data),
  deleteExercise: (id) => api.delete(`/api/v1/exercises/${id}/`),

  // Trainings
  list: (params) => api.get('/api/v1/trainings/', { params }),
  create: (data) => api.post('/api/v1/trainings/', data),
  detail: (id) => api.get(`/api/v1/trainings/${id}/`),
  update: (id, data) => api.put(`/api/v1/trainings/${id}/`, data),
  delete: (id) => api.delete(`/api/v1/trainings/${id}/`),

  // Photos
  addPhoto: (trainingId, formData) =>
    api.post(`/api/v1/trainings/${trainingId}/photos/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deletePhoto: (trainingId, photoId) =>
    api.delete(`/api/v1/trainings/${trainingId}/photos/${photoId}/`),

  // Exercises within training
  addExercise: (trainingId, data) =>
    api.post(`/api/v1/trainings/${trainingId}/exercises/`, data),
  deleteTrainingExercise: (trainingId, teId) =>
    api.delete(`/api/v1/trainings/${trainingId}/exercises/${teId}/`),

  // Approaches (sets)
  addApproach: (trainingId, teId, data) =>
    api.post(
      `/api/v1/trainings/${trainingId}/exercises/${teId}/approaches/`,
      data
    ),
  updateApproach: (approachId, data) =>
    api.put(`/api/v1/approaches/${approachId}/`, data),
  deleteApproach: (approachId) =>
    api.delete(`/api/v1/approaches/${approachId}/`),

  // Saved trainings
  listSaved: () => api.get('/api/v1/saved-trainings/'),
  saveTraining: (data) => api.post('/api/v1/saved-trainings/', data),
  updateSaved: (id, data) => api.put(`/api/v1/saved-trainings/${id}/`, data),
  deleteSaved: (id) => api.delete(`/api/v1/saved-trainings/${id}/`),
  loadSaved: (id, data) => api.post(`/api/v1/saved-trainings/${id}/load/`, data),
};
