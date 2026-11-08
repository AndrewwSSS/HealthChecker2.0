import api from './client';

export const mealsApi = {
  list: (params) => api.get('/api/v1/meals/', { params }),
  create: (data) => api.post('/api/v1/meals/create/', data),
  delete: (mealId) => api.delete(`/api/v1/meals/${mealId}/`),

  addProduct: (mealId, data) =>
    api.post(`/api/v1/meals/${mealId}/add-product/`, data),
  removeProduct: (mealId, productId) =>
    api.delete(`/api/v1/meals/${mealId}/remove-product/${productId}/`),
  updateProduct: (mealId, productId, data) =>
    api.put(`/api/v1/meals/${mealId}/update-product/${productId}/`, data),

  addDish: (mealId, data) =>
    api.post(`/api/v1/meals/${mealId}/add-dish/`, data),
  removeDish: (mealId, dishId) =>
    api.delete(`/api/v1/meals/${mealId}/remove-dish/${dishId}/`),
  updateDish: (mealId, dishId, data) =>
    api.put(`/api/v1/meals/${mealId}/update-dish/${dishId}/`, data),

  analyzePhoto: (mealId, formData) =>
    api.post(`/api/v1/meals/${mealId}/analyze-photo/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  updateAiNutrition: (mealId, data) =>
    api.put(`/api/v1/meals/${mealId}/ai-nutrition/`, data),

  // Saved meals
  listSaved: () => api.get('/api/v1/saved-meals/'),
  saveMeal: (data) => api.post('/api/v1/saved-meals/', data),
  deleteSaved: (savedMealId) =>
    api.delete(`/api/v1/saved-meals/${savedMealId}/`),
  loadSaved: (savedMealId, data) =>
    api.post(`/api/v1/saved-meals/${savedMealId}/load/`, data),
};
