import api from './api';

const fresh = { _cache: false };

export const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
export const inrShort = (n) => {
  const v = Number(n) || 0;
  if (v >= 10000000) return '₹' + (v / 10000000).toFixed(v % 10000000 === 0 ? 0 : 1) + 'Cr';
  if (v >= 100000) return '₹' + (v / 100000).toFixed(v % 100000 === 0 ? 0 : 1) + 'L';
  if (v >= 1000) return '₹' + (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'k';
  return '₹' + Math.round(v);
};
export const fmtDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};
export const daysFromNow = (d) => Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);

/* ------------------------------ public ------------------------------- */
export const getMeta = () => api.get('/navigator/meta').then((r) => r.data.data);
export const getHospitals = (params = {}) => api.get('/navigator/hospitals', { params, ...fresh }).then((r) => r.data);
export const getHospital = (id) => api.get(`/navigator/hospitals/${id}`, fresh).then((r) => r.data.data);
export const getDoctors = (params = {}) => api.get('/navigator/doctors', { params, ...fresh }).then((r) => r.data);
export const estimateCost = (body) => api.post('/navigator/estimate', body).then((r) => r.data.data);
export const compareHospitals = (body) => api.post('/navigator/compare', body).then((r) => r.data.data);
export const predictCost = (body) => api.post('/navigator/predict', body).then((r) => r.data.data);
export const getEmergency = (params = {}) => api.get('/navigator/emergency', { params, ...fresh }).then((r) => r.data);
export const getNearbyOsm = (params) => api.get('/navigator/nearby-osm', { params, ...fresh, timeout: 25000 }).then((r) => r.data.data);
export const triageSymptoms = (body) => api.post('/navigator/assistant/triage', body, { timeout: 25000 }).then((r) => r.data.data);
export const verifyClaim = (text) => api.post('/navigator/verify', { text }, { timeout: 25000 }).then((r) => r.data.data);
export const askChatbot = (message, history = []) => api.post('/chatbot', { message, history }, { timeout: 25000 }).then((r) => r.data);

/* ----------------------- ML2 / ML3 / ML4 / ML5 ----------------------- */
export const assessBudgetRisk = (body) => api.post('/navigator/budget-risk', body).then((r) => r.data.data);
export const rankHospitalsML4 = (body) => api.post('/navigator/rank-ml4', body).then((r) => r.data.data);
export const auditBill = (body) => api.post('/navigator/bill-audit', body).then((r) => r.data.data);
export const getBillAudits = () => api.get('/navigator/bill-audits', fresh).then((r) => r.data.data);
export const dismissBillFinding = (auditId, findingId, dismissed = true, reason = '') =>
  api.patch(`/navigator/bill-audits/${auditId}/findings/${findingId}/dismiss`, { dismissed, reason }).then((r) => r.data.data);
export const importBillToPlan = (auditId, planId) =>
  api.post(`/navigator/bill-audits/${auditId}/import-to-plan`, { planId }).then((r) => r.data.data);

export const getHospitalReviews = (hospitalId) => api.get(`/navigator/hospitals/${hospitalId}/reviews`, fresh).then((r) => r.data);
export const submitHospitalReview = (hospitalId, body) => api.post(`/navigator/hospitals/${hospitalId}/reviews`, body).then((r) => r.data.data);
export const withdrawHospitalReview = (hospitalId, reviewId) => api.delete(`/navigator/hospitals/${hospitalId}/reviews/${reviewId}`).then((r) => r.data);
export const reportHospitalReview = (reviewId, reason) => api.post(`/navigator/reviews/${reviewId}/report`, { reason }).then((r) => r.data);
export const appealHospitalReview = (reviewId, reason) => api.post(`/navigator/reviews/${reviewId}/appeal`, { reason }).then((r) => r.data.data);

/* ------------------------------- plans ------------------------------- */
export const getPlans = () => api.get('/plans', fresh).then((r) => r.data);
export const getPlan = (id) => api.get(`/plans/${id}`, fresh).then((r) => r.data.data);
export const createPlan = (body) => api.post('/plans', body).then((r) => r.data.data);
export const updatePlan = (id, body) => api.patch(`/plans/${id}`, body).then((r) => r.data.data);
export const deletePlan = (id) => api.delete(`/plans/${id}`).then((r) => r.data);
export const generateJourney = (id, language = 'English') => api.post(`/plans/${id}/journey`, { language }, { timeout: 120000 }).then((r) => r.data);

/* ------------------------------ profile ------------------------------ */
export const getProfile = () => api.get('/profile', fresh).then((r) => r.data.data);
export const saveProfile = (body) => api.put('/profile', body).then((r) => r.data.data);
export const exportMyData = () => api.get('/profile/export', fresh).then((r) => r.data);
export const deleteMyData = () => api.delete('/profile/data').then((r) => r.data);
export const getMyActivity = () => api.get('/profile/activity', fresh).then((r) => r.data.data);

/* ----------------------------- documents ----------------------------- */
export const getDocSamples = () => api.get('/documents/samples', fresh).then((r) => r.data.data);
export const getDocuments = () => api.get('/documents', fresh).then((r) => r.data.data);
export const analyzeDocument = (body) => api.post('/documents', body, { timeout: 120000 }).then((r) => r.data);
export const deleteDocument = (id) => api.delete(`/documents/${id}`).then((r) => r.data);

/* ------------------------------ bookings ----------------------------- */
export const getMyBookings = () => api.get('/bookings', fresh).then((r) => r.data);
export const createBooking = (body) => api.post('/bookings', body).then((r) => r.data.data);
export const updateBooking = (id, status) => api.patch(`/bookings/${id}`, { status }).then((r) => r.data.data);
export const getDoctorProfile = () => api.get('/bookings/doctor/profile', fresh).then((r) => r.data.data);
export const saveDoctorProfile = (body) => api.put('/bookings/doctor/profile', body).then((r) => r.data.data);

/* ------------------------------- admin ------------------------------- */
export const adminOverview = () => api.get('/admin/navigator/overview', fresh).then((r) => r.data.data);
export const adminHospitals = (params = {}) => api.get('/admin/navigator/hospitals', { params, ...fresh }).then((r) => r.data);
export const adminUpdateHospital = (id, body) => api.patch(`/admin/navigator/hospitals/${id}`, body).then((r) => r.data.data);
export const adminResetHospital = (id) => api.delete(`/admin/navigator/hospitals/${id}/override`).then((r) => r.data);
export const adminClaims = () => api.get('/admin/navigator/claims', fresh).then((r) => r.data.data);
export const adminAudit = () => api.get('/admin/navigator/audit', fresh).then((r) => r.data.data);
export const adminEstimates = () => api.get('/admin/navigator/estimates', fresh).then((r) => r.data.data);
export const adminReviews = (filter = 'flagged') => api.get('/admin/navigator/reviews', { params: { filter }, ...fresh }).then((r) => r.data);
export const adminModerateReview = (id, action, reason = '') => api.patch(`/admin/navigator/reviews/${id}/moderate`, { action, reason }).then((r) => r.data.data);
