/**
 * In-browser database for local testing. Same function signatures as supabaseDb.ts,
 * backed by localStorage and seeded from seed.ts on first use.
 */
import {
  seedCompanies, seedExperiences, seedQuestions, seedRecommendations, seedResources, seedUsers,
} from './seed';
import type {
  AddUserResult, Company, InterviewExperience, NewUser, Question, Recommendation, Resource, Role, UserRoleRow,
} from '../types';

const PREFIX = 'bitsprep:';
const SEEDS = {
  companies: seedCompanies,
  questions: seedQuestions,
  resources: seedResources,
  recommendations: seedRecommendations,
  experiences: seedExperiences,
  users: seedUsers,
};
type TableName = keyof typeof SEEDS;
type Row<T extends TableName> = (typeof SEEDS)[T][number];

const memory: Partial<Record<TableName, unknown[]>> = {};

const read = <T extends TableName>(table: T): Row<T>[] => {
  try {
    const raw = localStorage.getItem(PREFIX + table);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage unavailable — fall back to memory */
  }
  return ((memory[table] as Row<T>[]) ??= structuredClone(SEEDS[table]) as Row<T>[]);
};

const write = <T extends TableName>(table: T, rows: Row<T>[]) => {
  memory[table] = rows;
  try {
    localStorage.setItem(PREFIX + table, JSON.stringify(rows));
  } catch {
    /* ignore */
  }
};

const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 50)); // mimic async network

export const resetLocalData = () => {
  (Object.keys(SEEDS) as TableName[]).forEach((t) => {
    delete memory[t];
    try {
      localStorage.removeItem(PREFIX + t);
    } catch {
      /* ignore */
    }
  });
};

/* ---------- Questions ---------- */

const withCompanyName = (q: Question): Question => ({
  ...q,
  companyName: read('companies').find((c) => c.id === q.companyId)?.name || q.companyName || 'Unknown',
});

export const fetchQuestions = async (): Promise<Question[]> => delay(read('questions').map(withCompanyName));

export const addQuestion = async (q: Question): Promise<Question | null> => {
  const rows = read('questions');
  const existing = rows.findIndex((r) => r.text === q.text && r.companyId === q.companyId);
  const saved: Question = { ...q, id: existing >= 0 ? rows[existing].id : newId('q') };
  if (existing >= 0) rows.splice(existing, 1);
  write('questions', [saved, ...rows]);
  return delay(withCompanyName(saved));
};

/* ---------- Companies ---------- */

export const fetchCompanies = async (): Promise<Company[]> => delay(read('companies'));

export const addCompany = async (c: Company): Promise<Company | null> => {
  const rows = read('companies');
  if (rows.some((r) => r.name.toLowerCase() === c.name.toLowerCase())) {
    console.error('Error adding company: duplicate name', c.name);
    return null;
  }
  const saved = { ...c, id: newId('c') };
  write('companies', [...rows, saved]);
  return delay(saved);
};

/* ---------- Resources ---------- */

export const fetchResources = async (): Promise<Resource[]> => delay(read('resources'));

export const addResource = async (r: Resource): Promise<Resource | null> => {
  const saved = { ...r, id: newId('r') };
  write('resources', [saved, ...read('resources')]);
  return delay(saved);
};

/* ---------- Recommendations ---------- */

export const fetchRecommendations = async (): Promise<Recommendation[]> => delay(read('recommendations'));

export const addRecommendation = async (r: Recommendation): Promise<Recommendation | null> => {
  const saved = { ...r, id: newId('rec'), date: new Date().toLocaleDateString() };
  write('recommendations', [saved, ...read('recommendations')]);
  return delay(saved);
};

/* ---------- Interview experiences ---------- */

export const fetchExperiences = async (
  status: 'approved' | 'pending' | 'rejected' | 'all' = 'approved',
): Promise<InterviewExperience[]> =>
  delay(read('experiences').filter((x) => status === 'all' || x.status === status));

export const fetchContributorExperiences = async (contributorId: string): Promise<InterviewExperience[]> =>
  delay(read('experiences').filter((x) => x.contributorId === contributorId));

export const addExperience = async (e: Omit<InterviewExperience, 'id'>): Promise<InterviewExperience | null> => {
  const saved: InterviewExperience = {
    ...e,
    id: newId('x'),
    date: new Date().toLocaleDateString(),
    status: e.status || 'pending',
  };
  write('experiences', [saved, ...read('experiences')]);
  return delay(saved);
};

export const updateExperience = async (id: string, e: Partial<InterviewExperience>): Promise<boolean> => {
  const rows = read('experiences');
  const i = rows.findIndex((x) => x.id === id);
  if (i < 0) return delay(false);
  const { date: _date, id: _id, ...patch } = e;
  rows[i] = { ...rows[i], ...patch };
  write('experiences', rows);
  return delay(true);
};

/* ---------- User roles ---------- */

export const fetchUserRoles = async (): Promise<UserRoleRow[]> => delay(read('users'));

export const addUserRole = async ({ password: _pw, ...row }: NewUser): Promise<AddUserResult> => {
  const rows = read('users');
  if (rows.some((u) => u.email.toLowerCase() === row.email.toLowerCase())) return delay({ error: 'Email already exists' });
  write('users', [{ ...row, id: newId('u'), created_at: new Date().toISOString() }, ...rows]);
  return delay({ error: null });
};

export const getRoleForEmail = async (email: string): Promise<Role | null> =>
  delay(read('users').find((u) => u.email.toLowerCase() === email.toLowerCase())?.role ?? null);

/** Local test login: any whitelisted email signs in (password is not checked). */
export const findLocalUser = (email: string) =>
  read('users').find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
