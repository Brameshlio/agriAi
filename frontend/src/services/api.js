// Axios API client for Flask backend
// ====================================
// Centralised HTTP client with base URL and interceptors.

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000',
  timeout: 30000, // 30 seconds (AI inference can take a moment)
});

// Request interceptor – could add auth token here if needed
api.interceptors.request.use(
  (config) => config,
  (error)  => Promise.reject(error)
);

// Response interceptor – surface friendly errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error ||
      error.message ||
      'Network error – is the backend running?';
    return Promise.reject(new Error(message));
  }
);

// ── API methods ───────────────────────────────────────────────

/**
 * Send an image file to the Flask prediction endpoint.
 * @param {File} file – image file from <input type="file">
 * @returns {Promise<Object>} prediction result
 */
export const predictFromFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/predict', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

/**
 * Send a Firebase Storage URL to the Flask prediction endpoint.
 * @param {string} url – public Firebase Storage download URL
 * @returns {Promise<Object>} prediction result
 */
export const predictFromUrl = async (url) => {
  const response = await api.post('/predict', { url });
  return response.data;
};

/**
 * Check backend health.
 * @returns {Promise<Object>} health response
 */
export const checkHealth = async () => {
  const response = await api.get('/health');
  return response.data;
};

export default api;
