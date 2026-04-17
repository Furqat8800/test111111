import axios from 'axios';
import type { LoginResponse, Switch, Alert, SIEMServer, SIEMLog, TelegramChat, DashboardStats } from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080/api/v1';

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (username: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { username, password }).then(r => r.data),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardApi = {
  get: () => api.get<DashboardStats>('/dashboard').then(r => r.data),
};

// ─── Switches ─────────────────────────────────────────────────────────────────
export const switchApi = {
  list: (params?: Record<string, string>) =>
    api.get<Switch[]>('/switches', { params }).then(r => r.data),
  get: (id: number) => api.get<Switch>(`/switches/${id}`).then(r => r.data),
  create: (data: Partial<Switch>) => api.post<Switch>('/switches', data).then(r => r.data),
  update: (id: number, data: Partial<Switch>) =>
    api.put<Switch>(`/switches/${id}`, data).then(r => r.data),
  delete: (id: number) => api.delete(`/switches/${id}`),
  getMetrics: (id: number) => api.get(`/switches/${id}/metrics`).then(r => r.data),
  getPorts: (id: number) => api.get(`/switches/${id}/ports`).then(r => r.data),
  poll: (id: number) => api.post(`/switches/${id}/poll`).then(r => r.data),
};

// ─── Alerts ──────────────────────────────────────────────────────────────────
export const alertApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<Alert[]>('/alerts', { params }).then(r => r.data),
  get: (id: number) => api.get<Alert>(`/alerts/${id}`).then(r => r.data),
  stats: () => api.get('/alerts/stats').then(r => r.data),
  acknowledge: (id: number) => api.post(`/alerts/${id}/ack`).then(r => r.data),
  resolve: (id: number) => api.post(`/alerts/${id}/resolve`).then(r => r.data),
};

// ─── SIEM ─────────────────────────────────────────────────────────────────────
export const siemApi = {
  listServers: () => api.get<SIEMServer[]>('/siem/servers').then(r => r.data),
  getServer: (id: number) => api.get<SIEMServer>(`/siem/servers/${id}`).then(r => r.data),
  createServer: (data: Partial<SIEMServer>) =>
    api.post<SIEMServer>('/siem/servers', data).then(r => r.data),
  updateServer: (id: number, data: Partial<SIEMServer>) =>
    api.put<SIEMServer>(`/siem/servers/${id}`, data).then(r => r.data),
  deleteServer: (id: number) => api.delete(`/siem/servers/${id}`),
  toggleServer: (id: number) =>
    api.patch<{ enabled: boolean }>(`/siem/servers/${id}/toggle`).then(r => r.data),
  testServer: (id: number) => api.post(`/siem/servers/${id}/test`).then(r => r.data),
  getLogs: (params?: Record<string, string | number>) =>
    api.get<SIEMLog[]>('/siem/logs', { params }).then(r => r.data),
};

// ─── Telegram ─────────────────────────────────────────────────────────────────
export const telegramApi = {
  getConfig: () => api.get('/telegram/config').then(r => r.data),
  updateConfig: (data: any) => api.put('/telegram/config', data).then(r => r.data),
  test: () => api.post('/telegram/test').then(r => r.data),
  getChats: () => api.get<TelegramChat[]>('/telegram/chats').then(r => r.data),
  updateChatFilters: (id: number, data: Partial<TelegramChat>) =>
    api.put(`/telegram/chats/${id}/filters`, data).then(r => r.data),
};

// ─── Email ────────────────────────────────────────────────────────────────────
export const emailApi = {
  getConfig: () => api.get('/email/config').then(r => r.data),
  updateConfig: (data: any) => api.put('/email/config', data).then(r => r.data),
  test: (to: string) => api.post('/email/test', { to }).then(r => r.data),
};

// ─── Settings ─────────────────────────────────────────────────────────────────
export const settingsApi = {
  get: () => api.get('/settings').then(r => r.data),
  update: (data: any) => api.put('/settings', data).then(r => r.data),
};

export default api;
