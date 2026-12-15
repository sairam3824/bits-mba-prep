/**
 * Where the app keeps its data (VITE_DATA_MODE):
 *   "local"    → in-browser test database with sample data and test logins.
 *   "api"      → this project's own backend (backend/, FastAPI + MySQL) at /api — used on the server.
 *   "supabase" → a Supabase project (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
 * Unset: local, unless a Supabase URL is configured.
 */
export type DataMode = 'local' | 'api' | 'supabase';

const explicit = import.meta.env.VITE_DATA_MODE as string | undefined;
export const dataMode: DataMode =
  explicit === 'local' || explicit === 'api' || explicit === 'supabase'
    ? explicit
    : import.meta.env.VITE_SUPABASE_URL
      ? 'supabase'
      : 'local';

export const isLocalMode = dataMode === 'local';
export const isApiMode = dataMode === 'api';
