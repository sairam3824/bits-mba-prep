import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './lib/supabase';
import { isApiMode, isLocalMode } from './lib/mode';
import { apiLogin, apiLogout, apiMe } from './lib/apiDb';
import { getRoleForEmail } from './lib/db';
import { findLocalUser } from './lib/localDb';
import type { Role } from './types';

export interface AppUser {
  id: string;
  email?: string;
}

interface AuthValue {
  user: AppUser | null;
  role: Role | null;
  loading: boolean;
  signOut: () => Promise<void>;
  /** Local mode only: sign in as any email (whitelisted emails get their role; others are students). */
  localSignIn: (email: string) => void;
  /** API mode only: email + password against the backend. Throws with the server's message on failure. */
  apiSignIn: (email: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | undefined>(undefined);

const INSTITUTE_DOMAIN = '@pilani.bits-pilani.ac.in';
const LOCAL_SESSION_KEY = 'bitsprep:session';

const readLocalSession = (): AppUser | null => {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);

  const resolveRole = async (email?: string, provider?: string) => {
    if (!email) {
      setRole(null);
      return;
    }
    try {
      const found = await getRoleForEmail(email);
      if (!found && provider === 'google' && !email.endsWith(INSTITUTE_DOMAIN)) {
        await supabase.auth.signOut();
        alert(`Access Denied: Please use your institutional email (${INSTITUTE_DOMAIN}).`);
        return;
      }
      if (!found) console.warn('User not in whitelist:', email);
      setRole(found ?? 'student');
    } catch (e) {
      console.error('Error fetching user role:', e);
      setRole('student');
    }
  };

  useEffect(() => {
    if (isApiMode) {
      apiMe()
        .then((u) => {
          setUser(u ? { id: String(u.id), email: u.email } : null);
          setRole(u?.role ?? null);
        })
        .catch((e) => console.error('Could not reach the server:', e))
        .finally(() => setLoading(false));
      return;
    }
    if (isLocalMode) {
      const s = readLocalSession();
      setUser(s);
      void resolveRole(s?.email);
      setLoading(false);
      return;
    }
    const apply = (u: { id: string; email?: string; app_metadata?: { provider?: string } } | null) => {
      setUser(u ? { id: u.id, email: u.email } : null);
      void resolveRole(u?.email, u?.app_metadata?.provider);
      setLoading(false);
    };
    supabase.auth.getSession().then(({ data: { session } }) => apply(session?.user ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, session) => apply(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  const localSignIn = (email: string) => {
    const found = findLocalUser(email);
    const u: AppUser = { id: found?.id ?? `local-${email.toLowerCase()}`, email: found?.email ?? email };
    try {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(u));
    } catch {
      /* ignore */
    }
    setUser(u);
    void resolveRole(u.email);
  };

  const apiSignIn = async (email: string, password: string) => {
    const u = await apiLogin(email, password);
    setUser({ id: String(u.id), email: u.email });
    setRole(u.role);
  };

  const signOut = async () => {
    if (isApiMode) {
      await apiLogout().catch(() => undefined);
    } else if (isLocalMode) {
      try {
        localStorage.removeItem(LOCAL_SESSION_KEY);
      } catch {
        /* ignore */
      }
    } else {
      await supabase.auth.signOut();
    }
    setRole(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, signOut, localSignIn, apiSignIn }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
