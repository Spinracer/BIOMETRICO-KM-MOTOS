import axios from 'axios'

// En entornos de contenedores con proxy nginx (7820 etc), conviene usar ruta relativa para que nginx redirija a backend.
// En local se puede sobrescribir con VITE_API_URL en .env:
//   VITE_API_URL=http://localhost:8000
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// Auth
export const login = (username, password) =>
  api.post('/auth/login', new URLSearchParams({ username, password })).then(r => r.data)

export const getMe = () => api.get('/auth/me').then(r => r.data)

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats').then(r => r.data)
export const getDashboardAnalytics = (days = 30) => api.get('/dashboard/analytics', { params: { days } }).then(r => r.data)

// Employees
export const getEmployees = (params) => api.get('/employees', { params }).then(r => r.data)
export const getDepartments = () => api.get('/employees/departments').then(r => r.data)
export const createEmployee = (data) => api.post('/employees', data).then(r => r.data)
export const updateEmployee = (id, data) => api.put(`/employees/${id}`, data).then(r => r.data)
export const updateEmployeePhoto = (id, photo) => api.put(`/employees/${id}/photo`, { photo }).then(r => r.data)
export const deleteEmployee = (id) => api.delete(`/employees/${id}`).then(r => r.data)

// Attendance
export const getAttendance = (params) => api.get('/attendance', { params }).then(r => r.data)
export const getDailySummary = (date) => api.get('/attendance/daily-summary', { params: { date } }).then(r => r.data)

// Schedules
export const getSchedules = (params) => api.get('/schedules', { params }).then(r => r.data)
export const createSchedule = (data) => api.post('/schedules', data).then(r => r.data)
export const createScheduleBulk = (data) => api.post('/schedules/bulk', data).then(r => r.data)
export const deleteSchedule = (id) => api.delete(`/schedules/${id}`).then(r => r.data)

// Alerts
export const getAlerts = (params) => api.get('/alerts', { params }).then(r => r.data)
export const resolveAlert = (id) => api.patch(`/alerts/${id}/resolve`).then(r => r.data)

// Sync
export const triggerSync = (days_back = 1) => api.post('/sync', null, { params: { days_back } }).then(r => r.data)
export const getSyncStatus = () => api.get('/sync/status').then(r => r.data)

// Reports
export const getAttendanceReport = (params) => api.get('/reports/attendance', { params }).then(r => r.data)
export const downloadAttendanceExcel = (params) => api.get('/reports/attendance', {
  params: { ...params, format: 'excel' }, responseType: 'blob'
}).then(r => r.data)

// Configuration
export const getConfig = () => api.get('/config').then(r => r.data)
export const updateConfig = (key, value) => api.put('/config', { key, value }).then(r => r.data)

// Users
export const getUsers = () => api.get('/users').then(r => r.data)
export const createUser = (data) => api.post('/users', data).then(r => r.data)
export const updateUser = (id, data) => api.put(`/users/${id}`, data).then(r => r.data)
export const deleteUser = (id) => api.delete(`/users/${id}`).then(r => r.data)

export default api
