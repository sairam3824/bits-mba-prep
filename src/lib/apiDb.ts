/**
 * Data layer for the project's own backend (backend/app). Same signatures as
 * localDb.ts / supabaseDb.ts. The session is an HttpOnly cookie set by the
 * server, so requests just include credentials.
 */
import type {
  AddUserResult, Company, InterviewExperience, NewUser, Question, Recommendation, Resource, Role, UserRoleRow,
} from '../types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const api = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      msg = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail ?? body);
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
};

const post = <T,>(path: string, body: unknown, method = 'POST') => api<T>(path, { method, body: JSON.stringify(body) });

/** Reads return [] and writes return null on failure, like the other data layers. */
const safe = async <T,>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return await fn();
  } catch (e) {
    console.error(`Error ${label}:`, e);
    if (fallback === null && e instanceof ApiError && e.status !== 401) alert(`${label}: ${e.message}`);
    return fallback;
  }
};

export const fetchQuestions = () => safe('fetching questions', () => api<Question[]>('/questions'), [] as Question[]);
export const addQuestion = (q: Question) =>
  safe('adding question', () => post<Question>('/questions', q), null as Question | null);

export const fetchCompanies = () => safe('fetching companies', () => api<Company[]>('/companies'), [] as Company[]);
export const addCompany = (c: Company) => safe('adding company', () => post<Company>('/companies', c), null as Company | null);

export const fetchResources = () => safe('fetching resources', () => api<Resource[]>('/resources'), [] as Resource[]);
export const addResource = (r: Resource) => safe('adding resource', () => post<Resource>('/resources', r), null as Resource | null);

export const fetchRecommendations = () =>
  safe('fetching recommendations', () => api<Recommendation[]>('/recommendations'), [] as Recommendation[]);
export const addRecommendation = (r: Recommendation) =>
  safe('adding recommendation', () => post<Recommendation>('/recommendations', r), null as Recommendation | null);

export const fetchExperiences = (status: 'approved' | 'pending' | 'rejected' | 'all' = 'approved') =>
  safe('fetching experiences', () => api<InterviewExperience[]>(`/experiences?status=${status}`), [] as InterviewExperience[]);
export const fetchContributorExperiences = (_contributorId: string) =>
  safe('fetching your experiences', () => api<InterviewExperience[]>('/experiences/mine'), [] as InterviewExperience[]);
export const addExperience = (e: Omit<InterviewExperience, 'id'>) =>
  safe('saving experience', () => post<InterviewExperience>('/experiences', e), null as InterviewExperience | null);
export const updateExperience = async (id: string, e: Partial<InterviewExperience>) =>
  (await safe('updating experience', () => post<{ ok: boolean }>(`/experiences/${id}`, e, 'PATCH'), null)) !== null;

export const fetchUserRoles = () => safe('fetching users', () => api<UserRoleRow[]>('/users'), [] as UserRoleRow[]);
export const addUserRole = async (row: NewUser): Promise<AddUserResult> => {
  try {
    const res = await post<{ temporaryPassword: string | null }>('/users', row);
    return { error: null, temporaryPassword: res.temporaryPassword };
  } catch (e) {
    return { error: (e as Error).message };
  }
};

/** Not used in api mode: the role comes from /api/auth/me. */
export const getRoleForEmail = async (_email: string): Promise<Role | null> => null;

/* ---------- auth ---------- */

export interface ApiUser {
  id: number;
  email: string;
  full_name: string | null;
  role: Role;
}
export const apiMe = () => api<ApiUser | null>('/auth/me');
export const apiLogin = (email: string, password: string) => post<ApiUser>('/auth/login', { email, password });
export const apiLogout = () => post<{ ok: boolean }>('/auth/logout', {});
