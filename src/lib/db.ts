import { dataMode } from './mode';
import * as apiImpl from './apiDb';
import * as local from './localDb';
import * as remote from './supabaseDb';

/** Data layer: picked once from VITE_DATA_MODE (see mode.ts). */
const impl = dataMode === 'api' ? apiImpl : dataMode === 'supabase' ? remote : local;

export const {
  fetchQuestions, addQuestion,
  fetchCompanies, addCompany,
  fetchResources, addResource,
  fetchRecommendations, addRecommendation,
  fetchExperiences, fetchContributorExperiences, addExperience, updateExperience,
  fetchUserRoles, addUserRole, getRoleForEmail,
} = impl;
