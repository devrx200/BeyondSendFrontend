import axios from 'axios';
import Swal from 'sweetalert2';   
export const BASE_HOST = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
export const API_VERSION = (import.meta.env.VITE_API_VERSION || 'v0').trim().replace(/^\/+|\/+$/g, '');
export const API_BASE_URL = `${BASE_HOST}/api/${API_VERSION}`;
export const getApiResponseData = (response) => {
  const body = response?.data ?? response;
  return body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'data')
    ? body.data
    : body;
};
let isRedirecting = false;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000,
  // Let Axios serialize objects as JSON and preserve FormData's multipart boundary.
});

apiClient.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('authToken') || localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === 'object' && !('data' in body)) {
      Object.defineProperty(body, 'data', { value: body, enumerable: false, writable: true });
    }
    return body;
  },
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Something went wrong';

    if (status === 401) {
      localStorage.removeItem('authToken');
      sessionStorage.removeItem('authToken');

      if (!isRedirecting && typeof window !== 'undefined') {
        const isAuthorizedPath = window.location.pathname.includes('/authorized') || window.location.pathname.includes('/dashboard');
        if (isAuthorizedPath) {
          isRedirecting = true;
          Swal.fire({
            icon: 'warning',
            title: 'Session Expired',
            text: 'Your session has expired. Please login again.',
            confirmButtonText: 'Login',
            allowOutsideClick: false,
          }).then(() => {
            window.location.href = '/';
          });
        }
      }
    }

    return Promise.reject({
      status,
      message,
      data: error.response?.data,
      response: error.response,
      originalError: error,
    });
  }
);

export { apiClient };
export default apiClient;
