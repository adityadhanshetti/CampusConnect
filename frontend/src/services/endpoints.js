import api, { unwrap, unwrapWithMessage } from './api'

/** Removes empty values so optional filters never reach the URL as "undefined". */
const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))

export const authApi = {
  /** The CampusConnect account behind the Clerk session. Sign in and passwords are handled by Clerk. */
  me: () => unwrap(api.get('/account/me')),
}

export const studentsApi = {
  me: () => unwrap(api.get('/students/me')),
  update: (body) => unwrap(api.put('/students/me', body)),
  get: (id) => unwrap(api.get(`/students/${id}`)),
  reputation: (id) => unwrap(api.get(`/students/${id}/feedback`)),
  search: (params) => unwrap(api.get('/students/search', { params: clean(params) })),
  recommendations: (params) => unwrap(api.get('/students/recommendations', { params: clean(params) })),
}

export const helpApi = {
  list: (params) => unwrap(api.get('/help-requests', { params: clean(params) })),
  get: (id) => unwrap(api.get(`/help-requests/${id}`)),
  create: (body) => unwrap(api.post('/help-requests', body)),
  update: (id, body) => unwrap(api.put(`/help-requests/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/help-requests/${id}`)),
  close: (id) => unwrap(api.put(`/help-requests/${id}/close`)),
  toggleSave: (id) => unwrapWithMessage(api.post(`/help-requests/${id}/save`)),
  recommended: (id, limit = 6) => unwrap(api.get(`/help-requests/${id}/recommendations`, { params: { limit } })),
}

export const requestsApi = {
  send: (body) => unwrap(api.post('/collaboration-requests', body)),
  received: (status) => unwrap(api.get('/collaboration-requests/received', { params: clean({ status }) })),
  sent: (status) => unwrap(api.get('/collaboration-requests/sent', { params: clean({ status }) })),
  accept: (id) => unwrap(api.put(`/collaboration-requests/${id}/accept`)),
  reject: (id) => unwrap(api.put(`/collaboration-requests/${id}/reject`)),
  cancel: (id) => unwrap(api.put(`/collaboration-requests/${id}/cancel`)),
}

export const collabApi = {
  list: () => unwrap(api.get('/collaborations')),
  get: (id) => unwrap(api.get(`/collaborations/${id}`)),
  update: (id, body) => unwrap(api.put(`/collaborations/${id}`, body)),
  complete: (id) => unwrap(api.put(`/collaborations/${id}/complete`)),
  tasks: (id) => unwrap(api.get(`/collaborations/${id}/tasks`)),
  createTask: (id, body) => unwrap(api.post(`/collaborations/${id}/tasks`, body)),
  updateTask: (taskId, body) => unwrap(api.put(`/tasks/${taskId}`, body)),
  deleteTask: (taskId) => unwrap(api.delete(`/tasks/${taskId}`)),
  addMilestone: (id, body) => unwrap(api.post(`/collaborations/${id}/milestones`, body)),
  setMilestone: (id, milestoneId, completed) =>
    unwrap(api.put(`/collaborations/${id}/milestones/${milestoneId}`, { completed })),
  deleteMilestone: (id, milestoneId) => unwrap(api.delete(`/collaborations/${id}/milestones/${milestoneId}`)),
  addResource: (id, body) => unwrap(api.post(`/collaborations/${id}/resources`, body)),
  deleteResource: (id, resourceId) => unwrap(api.delete(`/collaborations/${id}/resources/${resourceId}`)),
  messages: (id, page = 0, size = 40) => unwrap(api.get(`/collaborations/${id}/messages`, { params: { page, size } })),
  sendMessage: (id, content) => unwrap(api.post(`/collaborations/${id}/messages`, { content })),
  feedback: (id) => unwrap(api.get(`/collaborations/${id}/feedback`)),
  submitFeedback: (body) => unwrap(api.post('/feedback', body)),
}

export const discussionApi = {
  list: (params) => unwrap(api.get('/discussions', { params: clean(params) })),
  get: (id) => unwrap(api.get(`/discussions/${id}`)),
  create: (body) => unwrap(api.post('/discussions', body)),
  remove: (id) => unwrap(api.delete(`/discussions/${id}`)),
  like: (id) => unwrap(api.post(`/discussions/${id}/like`)),
  comments: (id) => unwrap(api.get(`/discussions/${id}/comments`)),
  addComment: (id, body) => unwrap(api.post(`/discussions/${id}/comments`, body)),
  removeComment: (id) => unwrap(api.delete(`/comments/${id}`)),
}

export const teamApi = {
  list: (params) => unwrap(api.get('/teams', { params: clean(params) })),
  get: (id) => unwrap(api.get(`/teams/${id}`)),
  create: (body) => unwrap(api.post('/teams', body)),
  close: (id) => unwrap(api.put(`/teams/${id}/close`)),
  remove: (id) => unwrap(api.delete(`/teams/${id}`)),
  apply: (id, body) => unwrap(api.post(`/teams/${id}/apply`, body)),
  applications: (id) => unwrap(api.get(`/teams/${id}/applications`)),
  mine: () => unwrap(api.get('/team-applications/mine')),
  accept: (id) => unwrap(api.put(`/team-applications/${id}/accept`)),
  reject: (id) => unwrap(api.put(`/team-applications/${id}/reject`)),
  withdraw: (id) => unwrap(api.put(`/team-applications/${id}/withdraw`)),
}

export const mentorApi = {
  mentors: (params) => unwrap(api.get('/mentorship/mentors', { params: clean(params) })),
  settings: (body) => unwrap(api.put('/mentorship/settings', body)),
  request: (body) => unwrap(api.post('/mentorship/requests', body)),
  received: () => unwrap(api.get('/mentorship/requests/received')),
  sent: () => unwrap(api.get('/mentorship/requests/sent')),
  accept: (id, note) => unwrap(api.put(`/mentorship/requests/${id}/accept`, { note })),
  reject: (id, note) => unwrap(api.put(`/mentorship/requests/${id}/reject`, { note })),
  complete: (id) => unwrap(api.put(`/mentorship/requests/${id}/complete`)),
  feedback: (id, body) => unwrap(api.post(`/mentorship/requests/${id}/feedback`, body)),
}

export const notificationApi = {
  list: (params) => unwrap(api.get('/notifications', { params: clean(params) })),
  unread: () => unwrap(api.get('/notifications/unread-count')),
  read: (id) => unwrap(api.put(`/notifications/${id}/read`)),
  readAll: () => unwrap(api.put('/notifications/read-all')),
  remove: (id) => unwrap(api.delete(`/notifications/${id}`)),
}

export const platformApi = {
  skills: () => unwrap(api.get('/skills')),
  stats: () => unwrap(api.get('/public/stats')),
  dashboard: () => unwrap(api.get('/dashboard')),
  report: (body) => unwrap(api.post('/reports', body)),
  upload: (file, imageOnly = false) => {
    const form = new FormData()
    form.append('file', file)
    return unwrap(api.post('/files', form, { params: { imageOnly }, headers: { 'Content-Type': 'multipart/form-data' } }))
  },
}

export const adminApi = {
  dashboard: () => unwrap(api.get('/admin/dashboard')),
  students: (params) => unwrap(api.get('/admin/students', { params: clean(params) })),
  suspend: (id) => unwrap(api.put(`/admin/students/${id}/suspend`)),
  activate: (id) => unwrap(api.put(`/admin/students/${id}/activate`)),
  skills: () => unwrap(api.get('/admin/skills')),
  createSkill: (body) => unwrap(api.post('/admin/skills', body)),
  updateSkill: (id, body) => unwrap(api.put(`/admin/skills/${id}`, body)),
  setSkillActive: (id, value) => unwrap(api.put(`/admin/skills/${id}/active`, null, { params: { value } })),
  deleteSkill: (id) => unwrap(api.delete(`/admin/skills/${id}`)),
  reports: (params) => unwrap(api.get('/admin/reports', { params: clean(params) })),
  resolveReport: (id, body) => unwrap(api.put(`/admin/reports/${id}`, body)),
  helpRequests: (params) => unwrap(api.get('/admin/help-requests', { params: clean(params) })),
  removeHelpRequest: (id) => unwrap(api.delete(`/admin/help-requests/${id}`)),
  discussions: (params) => unwrap(api.get('/admin/discussions', { params: clean(params) })),
  removeDiscussion: (id) => unwrap(api.delete(`/admin/discussions/${id}`)),
  removeTeam: (id) => unwrap(api.delete(`/admin/teams/${id}`)),
}
