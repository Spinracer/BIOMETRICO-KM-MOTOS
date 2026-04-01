import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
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
  api.post('/api/auth/login', new URLSearchParams({ username, password })).then(r => r.data)

export const getMe = () => api.get('/api/auth/me').then(r => r.data)

// Dashboard
export const getDashboardStats = () => api.get('/api/dashboard/stats').then(r => r.data)
export const getDashboardAnalytics = (days = 30) => api.get('/api/dashboard/analytics', { params: { days } }).then(r => r.data)

// Employees
export const getEmployees = (params) => api.get('/api/employees', { params }).then(r => r.data)
export const getDepartments = () => api.get('/api/employees/departments').then(r => r.data)
export const createEmployee = (data) => api.post('/api/employees', data).then(r => r.data)
export const updateEmployee = (id, data) => api.put(`/api/employees/${id}`, data).then(r => r.data)
export const updateEmployeePhoto = (id, photo) => api.put(`/api/employees/${id}/photo`, { photo }).then(r => r.data)
export const deleteEmployee = (id) => api.delete(`/api/employees/${id}`).then(r => r.data)

// Attendance
export const getAttendance = (params) => api.get('/api/attendance', { params }).then(r => r.data)
export const getDailySummary = (date) => api.get('/api/attendance/daily-summary', { params: { date } }).then(r => r.data)

// Schedules
export const getSchedules = (params) => api.get('/api/schedules', { params }).then(r => r.data)
export const createSchedule = (data) => api.post('/api/schedules', data).then(r => r.data)
export const createScheduleBulk = (data) => api.post('/api/schedules/bulk', data).then(r => r.data)
export const deleteSchedule = (id) => api.delete(`/api/schedules/${id}`).then(r => r.data)

// Alerts
export const getAlerts = (params) => api.get('/api/alerts', { params }).then(r => r.data)
export const resolveAlert = (id) => api.patch(`/api/alerts/${id}/resolve`).then(r => r.data)

// Sync
export const triggerSync = (days_back = 1) => api.post('/api/sync', null, { params: { days_back } }).then(r => r.data)
export const getSyncStatus = () => api.get('/api/sync/status').then(r => r.data)

// Reports
export const getAttendanceReport = (params) => api.get('/api/reports/attendance', { params }).then(r => r.data)
export const downloadAttendanceExcel = (params) => api.get('/api/reports/attendance', {
  params: { ...params, format: 'excel' }, responseType: 'blob'
}).then(r => r.data)

// Users
export const getUsers = () => api.get('/api/users').then(r => r.data)
export const createUser = (data) => api.post('/api/users', data).then(r => r.data)
export const updateUser = (id, data) => api.put(`/api/users/${id}`, data).then(r => r.data)
export const deleteUser = (id) => api.delete(`/api/users/${id}`).then(r => r.data)

export default api
