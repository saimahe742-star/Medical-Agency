import axios from 'axios';

export const TOKEN_KEY = 'sma_token';

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
});

// Attach the signed-in user's token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If a stored token is rejected, let the AuthContext clear the session.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !error.config?.url?.includes('/auth/login')) {
      window.dispatchEvent(new Event('sma:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
