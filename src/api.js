// Every call to the Astik Gate Pass API (backend docs/API.md) goes through this file.
//
// Security notes:
// - Login is an HttpOnly cookie set by the backend. This code never sees or stores a token.
// - Requests go to /api on this same origin (Vite proxies them to the backend; see vite.config.js),
//   so the SameSite=strict cookie is always sent and no CORS is needed.
// - IDs are URL-encoded before they go into a path, and query values go through URLSearchParams.

const BASE = '/api'

// Fired when the server says the session is gone (expired, signed out elsewhere, account disabled).
// AuthContext listens and sends the user back to the login page.
export const SESSION_EXPIRED_EVENT = 'astik:session-expired'

export class ApiError extends Error {
  constructor(message, status, fields = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    // [{ field: 'email', message: '...' }] on 400 validation errors
    this.fields = fields
  }

  // { email: 'Use your school email...', ... } for showing next to form fields
  fieldErrors() {
    return Object.fromEntries(this.fields.map((f) => [f.field, f.message]))
  }
}

const FALLBACK_MESSAGES = {
  401: 'Please sign in.',
  403: 'You do not have access to this.',
  404: 'Not found.',
  409: 'That conflicts with an existing record.',
  413: 'The file is too large. Files can be at most 4 MB.',
  415: 'Use a PDF, JPG or PNG file.',
  429: 'Too many requests. Please wait a few minutes and try again.',
}

function buildUrl(path, query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `${BASE}${path}${qs ? `?${qs}` : ''}`
}

const id = (value) => encodeURIComponent(String(value))

// `file`: send a File/Blob as the raw request body (document uploads) instead of JSON.
export async function apiRequest(path, { method = 'GET', body, file, query, signal } = {}) {
  let headers
  let payload
  if (file !== undefined) {
    headers = { 'Content-Type': file.type || 'application/octet-stream' }
    payload = file
  } else if (body !== undefined) {
    headers = { 'Content-Type': 'application/json' }
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      credentials: 'include',
      signal,
      headers,
      body: payload,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  if (res.status === 204) return null

  let data = null
  try {
    data = await res.json()
  } catch {
    // Non-JSON body (should not happen for this API)
  }

  if (!res.ok) {
    const message = data?.error?.message || FALLBACK_MESSAGES[res.status] || `Something went wrong (${res.status}).`
    // A 401 on a normal request means the session ended. Sign-in pages and the start-up
    // /auth/me check handle their own 401s, so they are not reported here.
    if (res.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
    throw new ApiError(message, res.status, data?.error?.fields ?? [])
  }
  return data
}

// ─── Health ─────────────────────────────────────────────────────────────────────
export const getHealth = () => apiRequest('/health')

// ─── Auth ───────────────────────────────────────────────────────────────────────
export const getMe = () => apiRequest('/auth/me').then((d) => d.user)
export const loginMember = (email, password) =>
  apiRequest('/auth/login', { method: 'POST', body: { email, password } }).then((d) => d.user)
export const loginAdmin = (email, password) =>
  apiRequest('/auth/admin/login', { method: 'POST', body: { email, password } }).then((d) => d.user)
export const logout = () => apiRequest('/auth/logout', { method: 'POST' })
// body: { role, firstName, lastName, email, schoolId, contactNumber?, password, confirmPassword }
//   plus program + yearLevel (student) or department + position (faculty): required by the API.
export const register = (body) => apiRequest('/auth/register', { method: 'POST', body })

// ─── Users ──────────────────────────────────────────────────────────────────────
// body: any of { firstName, lastName, contactNumber, licenseNumber, program, yearLevel, department, position }
export const updateMe = (body) => apiRequest('/users/me', { method: 'PATCH', body }).then((d) => d.user)
export const verifyUserRole = (userId) =>
  apiRequest(`/users/${id(userId)}/verify-role`, { method: 'PATCH' }).then((d) => d.user)

// ─── Vehicles ───────────────────────────────────────────────────────────────────
export const getMyVehicles = () => apiRequest('/vehicles/mine').then((d) => d.vehicles)
// body: { plateNumber, type, make?, model?, color? }
export const createVehicle = (body) => apiRequest('/vehicles', { method: 'POST', body }).then((d) => d.vehicle)

// ─── Sticker applications ───────────────────────────────────────────────────────
export const getMyApplications = (status) =>
  apiRequest('/sticker-applications/mine', { query: { status } }).then((d) => d.applications)
export const submitApplication = (vehicleId) =>
  apiRequest('/sticker-applications', { method: 'POST', body: { vehicleId } }).then((d) => d.application)
// Admin list. query: { status, applicantRole, q, page, limit, sort, order } → { applications, pagination }
export const listApplications = (query, signal) => apiRequest('/sticker-applications', { query, signal })
// Admin: { pending, approved, rejected, expired, total } in one request.
export const getApplicationCounts = () => apiRequest('/sticker-applications/counts').then((d) => d.counts)
// Applicant: upload or replace one document (PDF/JPG/PNG, max 4 MB). The body is the file itself.
// type: driversLicense | officialReceipt | schoolId | certificateOfRegistration
export const uploadDocument = (appId, type, file) =>
  apiRequest(`/sticker-applications/${id(appId)}/documents/${id(type)}`, { method: 'PUT', file }).then((d) => d.document)
export const getApplication = (appId) =>
  apiRequest(`/sticker-applications/${id(appId)}`).then((d) => d.application)
// { stickerNumber, expiresAt? ('YYYY-MM-DD'), allowedDays? (['mon', …]; empty = every day) }
export const approveApplication = (appId, body) =>
  apiRequest(`/sticker-applications/${id(appId)}/approve`, { method: 'PATCH', body }).then((d) => d.application)
export const rejectApplication = (appId, reason) =>
  apiRequest(`/sticker-applications/${id(appId)}/reject`, { method: 'PATCH', body: { reason } }).then((d) => d.application)
// Use as <img src>: the cookie is sent because it is the same origin.
export const stickerQrUrl = (appId) => `${BASE}/sticker-applications/${id(appId)}/qr`

// ─── User pages (added by the users frontend developer) ─────────────────────────
// query: { page, limit } → { records, pagination }
export const getMyParkingHistory = (query, signal) => apiRequest('/parking/history/me', { query, signal })

// ─── Admin dashboard ────────────────────────────────────────────────────────────
export const getDashboardStats = () => apiRequest('/admin/dashboard').then((d) => d.stats)
export const listActivities = (query, signal) => apiRequest('/admin/activities', { query, signal })

// ─── Parking ────────────────────────────────────────────────────────────────────
export const getParkingMap = () => apiRequest('/parking/map')
export const parkingLiveUrl = `${BASE}/parking/live`
// Admin: vehicles on campus now. query: { parkingAreaId, q, page, limit }
export const listCurrentParking = (query, signal) => apiRequest('/parking/current', { query, signal })
// Gate (guard/admin). body: exactly one of { qrCode, plateNumber, vehicleId }, plus gateCode?
export const scanVehicle = (body) => apiRequest('/parking/scan', { method: 'POST', body })
export const recordEntry = (body) => apiRequest('/parking/entry', { method: 'POST', body }).then((d) => d.record)
export const recordExit = (body) => apiRequest('/parking/exit', { method: 'POST', body }).then((d) => d.record)

// ─── TEMPORARY: old mock helpers (remove when the admin pages use the real API)
// The admin pages on main still import these three. They read src/mockData.js
// only; they never call the backend. The admin + guard developer deletes this
// section in their rewiring PR.
import { MOCK_APPLICANTS } from "./mockData";

const MOCK_DECISIONS_KEY = "astik_mock_decisions";
const mockDelay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function readMockDecisions() {
  try {
    return JSON.parse(localStorage.getItem(MOCK_DECISIONS_KEY)) || {};
  } catch {
    return {};
  }
}

function withMockStatus(applicant) {
  const d = readMockDecisions()[applicant._id];
  return { ...applicant, status: d?.status || "pending", decidedAt: d?.decidedAt || null };
}

/** @deprecated mock data only; use listApplications() */
export async function getApplicants({ status } = {}) {
  await mockDelay();
  const all = MOCK_APPLICANTS.map(withMockStatus);
  return status ? all.filter((a) => a.status === status) : all;
}

/** @deprecated mock data only; use getApplication() */
export async function getApplicant(applicantId) {
  await mockDelay();
  const found = MOCK_APPLICANTS.find((a) => a._id === String(applicantId));
  if (!found) throw new Error("Applicant not found.");
  return withMockStatus(found);
}

/** @deprecated mock data only; use approveApplication() / rejectApplication() */
export async function updateApplicantStatus(applicantId, status) {
  await mockDelay(100);
  const all = readMockDecisions();
  all[applicantId] = { status, decidedAt: new Date().toISOString() };
  localStorage.setItem(MOCK_DECISIONS_KEY, JSON.stringify(all));
  return withMockStatus(MOCK_APPLICANTS.find((a) => a._id === String(applicantId)));
}
