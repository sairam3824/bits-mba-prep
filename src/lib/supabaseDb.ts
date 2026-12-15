import { supabase } from './supabase';
import type {
  AddUserResult, Company, InterviewExperience, NewUser, Question, Recommendation, Resource, Role, UserRoleRow,
} from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */

const mapQuestion = (n: any): Question => ({
  id: String(n.id),
  companyId: String(n.companyId),
  companyName: n.companies?.name || 'Unknown',
  text: n.question,
  topic: n.topic,
  difficulty: n.difficulty,
  idealApproach: n.ideal_approach,
  frequency: 0,
  askedInBITS: n.askedAtBITS,
  role: n.role,
  domain: 'General',
});

const mapRecommendation = (n: any): Recommendation => ({
  id: n.id,
  facultyName: n.faculty_name,
  date: new Date(n.created_at).toLocaleDateString(),
  title: n.title,
  url: n.url,
  description: n.description,
  subject: n.subject,
  goal: n.goal,
  expectedLearning: n.expected_learning,
  remarks: n.remarks,
  timeToComplete: n.time_to_complete,
});

const mapExperience = (i: any): InterviewExperience => ({
  id: i.id,
  companyId: i.company_id,
  companyName: i.company_name,
  studentName: i.student_name,
  role: i.role,
  date: new Date(i.created_at).toLocaleDateString(),
  difficulty: i.difficulty,
  outcome: i.outcome,
  overallExperience: i.overall_experience,
  questions: [],
  roundsSnapshot: i.rounds_snapshot,
  status: i.status,
  contributorId: i.contributor_id,
  rejectionReason: i.rejection_reason,
  term: i.term,
  likes: i.likes,
  isVerified: i.is_verified_student,
});

/* ---------- Questions ---------- */

export const fetchQuestions = async (): Promise<Question[]> => {
  const { data, error } = await supabase
    .from('questions')
    .select('*, companies(name)')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('Error fetching questions:', error);
    return [];
  }
  return (data ?? []).map(mapQuestion);
};

export const addQuestion = async (q: Question): Promise<Question | null> => {
  const row = {
    companyId: q.companyId,
    question: q.text,
    topic: q.topic,
    difficulty: q.difficulty,
    ideal_approach: q.idealApproach,
    askedAtBITS: q.askedInBITS,
    role: q.role,
  };
  const { data, error } = await supabase
    .from('questions')
    .upsert([row], { onConflict: 'question, companyId' })
    .select('*, companies(name)')
    .single();
  if (error) {
    console.error('Error adding question:', error);
    return null;
  }
  return mapQuestion(data);
};

/* ---------- Companies ---------- */

export const fetchCompanies = async (): Promise<Company[]> => {
  const { data, error } = await supabase.from('companies').select('*');
  if (error) {
    console.error('Error fetching companies:', error);
    return [];
  }
  return (data ?? []).map((n: any) => ({
    id: String(n.id),
    name: n.name,
    sector: n.sector,
    logo: n.logo,
    description: n.description,
    roles: n.roles || [],
  }));
};

export const addCompany = async (c: Company): Promise<Company | null> => {
  const { id: _id, ...rest } = c;
  const { data, error } = await supabase.from('companies').insert([rest]).select().single();
  if (error) {
    console.error('Error adding company:', error);
    return null;
  }
  return { ...data, id: String(data.id) };
};

/* ---------- Resources ---------- */

export const fetchResources = async (): Promise<Resource[]> => {
  const { data, error } = await supabase.from('resources').select('*');
  if (error) {
    console.error('Error fetching resources:', error);
    return [];
  }
  return (data ?? []).map((n: any) => ({ ...n, id: String(n.id) }));
};

export const addResource = async (r: Resource): Promise<Resource | null> => {
  const { id: _id, ...rest } = r;
  const { data, error } = await supabase.from('resources').insert([rest]).select().single();
  if (error) {
    console.error('Error adding resource:', error);
    return null;
  }
  return { ...data, id: String(data.id) };
};

/* ---------- Faculty recommendations ---------- */

export const fetchRecommendations = async (): Promise<Recommendation[]> => {
  const { data, error } = await supabase
    .from('recommendations')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('Error fetching recommendations:', error);
    return [];
  }
  return (data ?? []).map(mapRecommendation);
};

export const addRecommendation = async (r: Recommendation): Promise<Recommendation | null> => {
  const row = {
    faculty_name: r.facultyName,
    title: r.title,
    url: r.url,
    description: r.description,
    subject: r.subject,
    goal: r.goal,
    expected_learning: r.expectedLearning,
    remarks: r.remarks,
    time_to_complete: r.timeToComplete,
  };
  const { data, error } = await supabase.from('recommendations').insert([row]).select().single();
  if (error) {
    console.error('Error adding recommendation:', error);
    return null;
  }
  return mapRecommendation(data);
};

/* ---------- Interview experiences ---------- */

export const fetchExperiences = async (
  status: 'approved' | 'pending' | 'rejected' | 'all' = 'approved',
): Promise<InterviewExperience[]> => {
  let query = supabase.from('interview_experiences').select('*').order('created_at', { ascending: false });
  if (status !== 'all') query = query.eq('status', status);
  const { data, error } = await query;
  if (error) {
    console.error('Error fetching experiences:', error);
    return [];
  }
  return (data ?? []).map(mapExperience);
};

export const fetchContributorExperiences = async (contributorId: string): Promise<InterviewExperience[]> => {
  const { data, error } = await supabase
    .from('interview_experiences')
    .select('*')
    .eq('contributor_id', contributorId)
    .order('created_at', { ascending: false });
  if (error) {
    console.error('Error fetching contributor experiences:', error);
    return [];
  }
  return (data ?? []).map(mapExperience);
};

export const addExperience = async (e: Omit<InterviewExperience, 'id'>): Promise<InterviewExperience | null> => {
  const row = {
    company_id: e.companyId,
    company_name: e.companyName,
    student_name: e.studentName,
    role: e.role,
    difficulty: e.difficulty,
    outcome: e.outcome,
    overall_experience: e.overallExperience,
    rounds_snapshot: e.roundsSnapshot,
    status: e.status || 'pending',
    contributor_id: e.contributorId,
    term: e.term,
  };
  const { data, error } = await supabase.from('interview_experiences').insert([row]).select().single();
  if (error) {
    console.error('Error adding experience:', error);
    return null;
  }
  return mapExperience(data);
};

export const updateExperience = async (id: string, e: Partial<InterviewExperience>): Promise<boolean> => {
  const row: Record<string, unknown> = {};
  if (e.companyId) row.company_id = e.companyId;
  if (e.companyName) row.company_name = e.companyName;
  if (e.studentName) row.student_name = e.studentName;
  if (e.role) row.role = e.role;
  if (e.term) row.term = e.term;
  if (e.difficulty) row.difficulty = e.difficulty;
  if (e.outcome) row.outcome = e.outcome;
  if (e.overallExperience) row.overall_experience = e.overallExperience;
  if (e.roundsSnapshot) row.rounds_snapshot = e.roundsSnapshot;
  if (e.status) row.status = e.status;
  if (e.rejectionReason !== undefined) row.rejection_reason = e.rejectionReason;
  const { error } = await supabase.from('interview_experiences').update(row).eq('id', id);
  if (error) {
    console.error('Error updating experience:', error);
    return false;
  }
  return true;
};

/* ---------- User roles (whitelist) ---------- */

export const fetchUserRoles = async (): Promise<UserRoleRow[]> => {
  const { data, error } = await supabase.from('user_roles').select('*').order('created_at', { ascending: false });
  if (error) {
    console.error('Error fetching users:', error);
    return [];
  }
  return data as UserRoleRow[];
};

export const addUserRole = async ({ password: _pw, ...row }: NewUser): Promise<AddUserResult> => {
  const { error } = await supabase.from('user_roles').insert(row);
  return { error: error ? error.message : null };
};

export const getRoleForEmail = async (email: string): Promise<Role | null> => {
  const { data, error } = await supabase.from('user_roles').select('role').eq('email', email).single();
  return error || !data ? null : (data.role as Role);
};
