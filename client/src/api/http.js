import axios from 'axios';

export const authSessionExpiredEvent = 'cabinet:auth-session-expired';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
  timeout: 10000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('cabinet.accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.endsWith('/auth/login')) {
      sessionStorage.removeItem('cabinet.accessToken');
      sessionStorage.removeItem('cabinet.user');
      window.dispatchEvent(new Event(authSessionExpiredEvent));
    }
    return Promise.reject(error);
  },
);
