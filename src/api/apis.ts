// api.ts
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

// Base API URL
const API_BASE_URL = "http://72.60.102.11:3100/api";
export const SOCKET_URL = "http://72.60.102.11:3100";

// export const SOCKET_URL = "http://localhost:3100";
// const API_BASE_URL = "http://localhost:3100/api";

// const API_BASE_URL = "http://192.168.0.5:3100/api";




// Helper to get token from localStorage
const getToken = (): string | null => localStorage.getItem("accessToken");

// Axios instance with token
const axiosWithToken: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to request if available
axiosWithToken.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `${token}`;
  }
  return config;
});

// Auto-logout on "Invalid or expired token" response
let isLoggingOut = false;
let logoutCallback: (() => void) | null = null;

/** Register a logout handler (call this from your App/Router component) */
export const setLogoutCallback = (cb: () => void) => {
  logoutCallback = cb;
};

axiosWithToken.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || "";

    if (
      !isLoggingOut &&
      (status === 401 ||
        message.toLowerCase().includes("invalid or expired token"))
    ) {
      isLoggingOut = true;
      console.warn("🔒 Token invalid/expired — logging out automatically");
      // Clear auth state
      localStorage.removeItem("accessToken");
      // Use the registered callback for soft navigation
      if (logoutCallback) {
        logoutCallback();
      }
      // Reset flag after a short delay so future logins can trigger logout again
      setTimeout(() => {
        isLoggingOut = false;
      }, 2000);
    }

    return Promise.reject(error);
  }
);

// Axios instance without token
const axiosWithoutToken: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// CRUD Operations with token
export const apiGet = <T = any>(
  url: string,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithToken.get<T>(url, config);

export const apiPost = <T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithToken.post<T>(url, data, config);

export const apiPut = <T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithToken.put<T>(url, data, config);

export const apiPatch = <T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithToken.patch<T>(url, data, config);

export const apiDelete = <T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> =>
  axiosWithToken.delete<T>(url, { ...config, data });

// CRUD Operations without token
export const apiGetWithoutToken = <T = any>(
  url: string,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithoutToken.get<T>(url, config);

export const apiPostWithoutToken = <T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => axiosWithoutToken.post<T>(url, data, config);

// File upload with token
export const apiUploadFile = <T = any>(
  url: string,
  file: File | Blob,
  fieldName = "file",
  extraData: Record<string, any> = {},
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => {
  const formData = new FormData();
  formData.append(fieldName, file);
  Object.entries(extraData).forEach(([key, value]) => {
    formData.append(key, value);
  });

  return axiosWithToken.post<T>(url, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    ...config,
  });
};

// File upload without token
export const apiUploadFileWithoutToken = <T = any>(
  url: string,
  file: File | Blob,
  fieldName = "file",
  extraData: Record<string, any> = {},
  config?: AxiosRequestConfig
): Promise<AxiosResponse<T>> => {
  const formData = new FormData();
  formData.append(fieldName, file);
  Object.entries(extraData).forEach(([key, value]) => {
    formData.append(key, value);
  });

  return axiosWithoutToken.post<T>(url, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    ...config,
  });
};
