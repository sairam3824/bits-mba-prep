import { createClient } from '@supabase/supabase-js';
import { dataMode } from './mode';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (dataMode === 'supabase' && (!url || !anonKey)) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.');
}

export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'local-mode-placeholder-key');
