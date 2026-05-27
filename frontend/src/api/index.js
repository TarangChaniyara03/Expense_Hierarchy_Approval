import axios from 'axios'

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers['Authorization'] = `Bearer ${token}`
  return cfg
})

export const authAPI = {
  login:          (data) => api.post('/auth/login', data),
  me:             ()     => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
}

export const usersAPI = {
  list:         (params)   => api.get('/users/', { params }),
  get:          (id)       => api.get(`/users/${id}`),
  create:       (data)     => api.post('/users/', data),
  update:       (id, data) => api.patch(`/users/${id}`, data),
  deactivate:   (id)       => api.delete(`/users/${id}`),
  hierarchy:    ()         => api.get('/users/hierarchy'),
  myChain:      ()         => api.get('/users/me/chain'),
  subordinates: (id)       => api.get(`/users/${id}/subordinates`),
  quotaStatus:  (id)       => api.get(`/users/${id}/quota-status`),
}

export const expensesAPI = {
  create:           (data)     => api.post('/expenses/', data),
  my:               (params)   => api.get('/expenses/my', { params }),
  get:              (id)       => api.get(`/expenses/${id}`),
  pendingApprovals: (params)   => api.get('/expenses/pending-approvals', { params }),
  allPending:       (params)   => api.get('/expenses/all-pending', { params }),
  team:             (params)   => api.get('/expenses/team', { params }),
  all:              (params)   => api.get('/expenses/all', { params }),
  action:           (id, data) => api.post(`/expenses/${id}/action`, data),
  revoke:           (id, data) => api.post(`/expenses/${id}/revoke`, data || {}),
  edit:             (id, data) => api.patch(`/expenses/${id}`, data),
  delete:           (id)       => api.delete(`/expenses/${id}`),
  exportExcel:      (params) => api.get('/expenses/export', {
    params,
    responseType: 'blob'
  }),
  myStats:          ()         => api.get('/expenses/stats/me'),
  adminStats:       ()         => api.get('/expenses/stats/admin'),
}

export default api
