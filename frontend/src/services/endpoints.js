import api from './api';

export const slotSyncApi = {
  // Public & Metadata
  getPublicStats: () => api.get('/meta/stats'),
  getCategories: () => api.get('/meta/categories'),
  getDepartments: () => api.get('/meta/departments'),
  getBuildings: () => api.get('/meta/buildings'),

  // Resources
  getResources: (params) => api.get('/resources', { params }),
  getResourceDetail: (id) => api.get(`/resources/${id}`),
  getResourceAvailability: (id, date) => api.get(`/resources/${id}/availability`, { params: { date } }),

  // Auth & Profile
  updateProfile: (payload) => api.put('/auth/me', payload),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPasswordWithOtp: (payload) => api.post('/auth/reset-password', payload),
  verifyRegistrationOtp: (payload) => api.post('/auth/verify-otp', payload),
  resendRegistrationOtp: (email) => api.post('/auth/resend-otp', { email }),

  // KL University Connected Campus Hub
  getCampusMapSummary: () => api.get('/campus/map-summary'),
  getResourceCompanions: (id) => api.get(`/campus/resources/${id}/companions`),
  getCampusClubs: () => api.get('/campus/clubs'),
  toggleJoinClub: (id) => api.post(`/campus/clubs/${id}/toggle-join`),
  getCampusEvents: () => api.get('/campus/events'),
  createCampusEvent: (payload) => api.post('/campus/events', payload),
  toggleEventRsvp: (id) => api.post(`/campus/events/${id}/toggle-rsvp`),
  getFavorites: () => api.get('/campus/favorites'),
  getFavoriteIds: () => api.get('/campus/favorites/ids'),
  toggleFavorite: (resourceId) => api.post(`/campus/favorites/${resourceId}/toggle`),
  getReliabilityScore: () => api.get('/campus/reliability'),
  getDevMailStatus: () => api.get('/dev/mail-status'),

  // Dashboard
  getMyDashboard: () => api.get('/dashboard/me'),

  // Bookings
  createBooking: (payload, idempotencyKey) => api.post('/bookings', payload, idempotencyKey ? {
    headers: { 'Idempotency-Key': idempotencyKey },
  } : undefined),
  previewRecurringBooking: (payload) => api.post('/bookings/recurring/preview', payload),
  createRecurringBooking: (payload) => api.post('/bookings/recurring', payload),
  getMyBookings: (params) => api.get('/bookings/my', { params }),
  getBooking: (id) => api.get(`/bookings/${id}`),
  cancelBooking: (id, reason) => api.patch(`/bookings/${id}/cancel`, { reason }),
  checkInBooking: (qrToken) => api.post('/bookings/check-in', { qrToken }),

  // Authorized QR Scanner (Faculty / Admin / DEV)
  scannerVerify: (code) => api.post('/scanner/verify', { code }),
  scannerCheckIn: (code) => api.post('/scanner/check-in', { code }),

  // Waiting List
  joinWaitlist: (payload) => api.post('/waiting-list', payload),
  getMyWaitlist: () => api.get('/waiting-list/my'),
  cancelWaitlist: (id) => api.delete(`/waiting-list/${id}`),
  acceptWaitlistOffer: (id, idempotencyKey) => api.post(`/waiting-list/${id}/accept-offer`, null, idempotencyKey ? {
    headers: { 'Idempotency-Key': idempotencyKey },
  } : undefined),

  // Notifications
  getNotifications: (params) => api.get('/notifications', { params }),
  markNotificationRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => api.patch('/notifications/read-all'),

  // Feedback & Bug Reports (with persistent attachments)
  submitFeedback: (formData) => api.post('/feedback', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getMyFeedback: (params) => api.get('/feedback/my', { params }),
  getFeedbackAttachment: (id) => api.get(`/feedback/${id}/attachment`, { responseType: 'blob' }),
  deleteFeedback: (id) => api.delete(`/feedback/${id}`),
  getAdminFeedback: (params) => api.get('/admin/feedback', { params }),
  updateFeedbackStatus: (id, payload) => api.patch(`/admin/feedback/${id}`, payload),

  // Admin
  getAdminDashboard: () => api.get('/admin/dashboard'),
  getAdminAnalytics: (period) => api.get('/admin/analytics', { params: { period } }),
  getAdminUsers: (params) => api.get('/admin/users', { params }),
  setUserStatus: (id, active) => api.patch(`/admin/users/${id}/status`, null, { params: { active } }),
  getAdminBookings: (params) => api.get('/admin/bookings', { params }),
  approveBooking: (id) => api.patch(`/admin/bookings/${id}/approve`),
  rejectBooking: (id, reason) => api.patch(`/admin/bookings/${id}/reject`, { reason }),
  adminCancelBooking: (id, reason) => api.patch(`/admin/bookings/${id}/cancel`, { reason }),
  createResource: (payload) => api.post('/admin/resources', payload),
  updateResource: (id, payload) => api.put(`/admin/resources/${id}`, payload),
  deactivateResource: (id) => api.delete(`/admin/resources/${id}`),
  uploadResourceImage: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/admin/resources/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  previewBlockedSlot: (resourceId, start, end) => api.get(`/admin/resources/${resourceId}/blocked-slots/preview`, {
    params: { start, end },
  }),
  addBlockedSlot: (resourceId, payload) => api.post(`/admin/resources/${resourceId}/blocked-slots`, payload),
  deleteBlockedSlot: (resourceId, blockId) => api.delete(`/admin/resources/${resourceId}/blocked-slots/${blockId}`),
  getAdminWaitlist: (params) => api.get('/admin/waiting-list', { params }),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }),

  // Public site config
  getSiteConfig: () => api.get('/meta/site-config'),

  // Exclusive DEV Control Plane
  getDevOverview: () => api.get('/dev/system-overview'),
  getDevSettings: () => api.get('/dev/site-settings'),
  updateDevSettings: (settings) => api.put('/dev/site-settings', { settings }),
  changeUserRole: (id, role) => api.patch(`/dev/users/${id}/role`, { role }),
  deleteUserPermanent: (id) => api.delete(`/dev/users/${id}`),
  sendBroadcast: (payload) => api.post('/dev/broadcast', payload),
  createDepartment: (payload) => api.post('/dev/departments', payload),
  deleteDepartment: (id) => api.delete(`/dev/departments/${id}`),
  createCategory: (payload) => api.post('/dev/categories', payload),
  deleteCategory: (id) => api.delete(`/dev/categories/${id}`),
};
