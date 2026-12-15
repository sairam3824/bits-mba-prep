export enum Difficulty {
  Easy = 'Easy',
  Medium = 'Medium',
  Hard = 'Hard',
}

export enum Topic {
  Analytics = 'Analytics',
  Product = 'Product Management',
  Finance = 'Finance',
  Consulting = 'Consulting',
  Behavioral = 'Behavioral',
  SQL = 'SQL',
  Python = 'Python',
  DataScience = 'Data Science',
  General = 'General',
}

export enum Subject {
  Python = 'Python',
  R = 'R Programming',
  DataViz = 'Data Visualization',
  Stats = 'Introduction to Statistics',
  TimeSeries = 'Time Series Analysis',
  DB = 'Database Modelling & Warehousing',
  Marketing = 'Marketing Management',
  Predictive = 'Predictive Analytics',
  DeepLearning = 'Deep Learning For Business',
  HR = 'Human Resources',
  NLP = 'NLP',
  Finance = 'Financial Analytics',
}

export type Role = 'admin' | 'faculty' | 'student' | 'contributor';
export type Outcome = 'Offer' | 'Rejected' | 'Waitlisted' | 'Unknown';
export type ExperienceStatus = 'pending' | 'approved' | 'rejected';

export interface Company {
  id: string;
  name: string;
  sector: string;
  logo: string;
  description: string;
  roles: string[];
}

export interface Question {
  id: string;
  companyId: string;
  companyName: string;
  text: string;
  topic: string;
  difficulty: Difficulty | string;
  idealApproach: string;
  frequency: number;
  askedInBITS: boolean;
  role: string;
  domain: string;
}

export interface Resource {
  id: string;
  title: string;
  url: string;
  description: string;
  category: string;
  source: string;
  duration: string;
}

export interface Recommendation {
  id: string;
  facultyName: string;
  date: string;
  title: string;
  url?: string;
  description: string;
  subject: Subject | string;
  goal: string;
  expectedLearning: string;
  remarks?: string;
  timeToComplete?: string;
}

export interface RoundQuestion {
  text: string;
}

export interface Round {
  id: string;
  type: string;
  difficulty: Difficulty | string;
  duration?: string;
  description?: string;
  questions: RoundQuestion[];
}

export interface InterviewExperience {
  id: string;
  companyId: string;
  companyName: string;
  studentName: string;
  role: string;
  date: string;
  difficulty: Difficulty | string;
  outcome: Outcome | string;
  overallExperience: string;
  questions: { id: string; text: string }[];
  roundsSnapshot?: Round[];
  status?: ExperienceStatus;
  contributorId?: string;
  rejectionReason?: string | null;
  term?: string;
  likes?: number;
  isVerified?: boolean;
}

export interface UserRoleRow {
  id: string;
  email: string;
  role: Role;
  auth_provider: 'google' | 'local';
  full_name: string | null;
  created_at: string;
}

export interface UploadResult {
  success: number;
  failed: number;
  errors: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  isError?: boolean;
}

export type View =
  | 'home'
  | 'questions'
  | 'resources'
  | 'companies'
  | 'recommendations'
  | 'analytics'
  | 'login'
  | 'admin'
  | 'faculty'
  | 'contributor';

export type NewUser = Omit<UserRoleRow, 'id' | 'created_at'> & { password?: string };

export interface AddUserResult {
  error: string | null;
  /** Set by the server when it generated a password because none was given. */
  temporaryPassword?: string | null;
}
