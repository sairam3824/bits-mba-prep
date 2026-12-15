import { useState, type FormEvent } from 'react';
import { CheckCircle2, FlaskConical, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isApiMode, isLocalMode } from '../lib/mode';
import { useAuth } from '../AuthContext';
import { seedUsers } from '../lib/seed';

const Login = ({ onLoginSuccess }: { onLoginSuccess: () => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [registered, setRegistered] = useState(false);

  const { localSignIn, apiSignIn } = useAuth();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocalMode) {
      localSignIn(email);
      onLoginSuccess();
      return;
    }
    setLoading(true);
    if (isApiMode) {
      try {
        await apiSignIn(email, password);
        onLoginSuccess();
      } catch (err) {
        setError((err as Error).message);
        setLoading(false);
      }
      return;
    }
    setError(null);
    if (isSignUp) {
      const { error: err } = await supabase.auth.signUp({ email, password });
      if (err) setError(err.message);
      else setRegistered(true);
      setLoading(false);
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) {
        setError(err.message);
        setLoading(false);
      } else onLoginSuccess();
    }
  };

  const google = async () => {
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
  };

  if (registered) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-gray-100 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Registration Successful!</h2>
          <p className="text-gray-500 mb-6">Please check your email to confirm your account. Once confirmed, you can log in.</p>
          <button
            onClick={() => {
              setRegistered(false);
              setIsSignUp(false);
            }}
            className="text-bits-blue font-bold hover:underline"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-bits-blue/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-8 h-8 text-bits-blue" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900">{isSignUp ? 'Create Account' : 'Welcome Back'}</h2>
          <p className="text-gray-500 mt-2">
            {isSignUp ? 'Set up your password to access the portal' : 'Sign in to access the portal'}
          </p>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">{error}</div>}

        <div className="space-y-4">
          {isLocalMode && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4" /> Local test mode
              </p>
              <p className="text-xs text-amber-900/80 mb-3">
                Data is stored in this browser only. Pick a test account, or type any email (password is ignored).
              </p>
              <div className="grid grid-cols-2 gap-2">
                {seedUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      localSignIn(u.email);
                      onLoginSuccess();
                    }}
                    className="bg-white border border-amber-200 hover:border-bits-blue hover:text-bits-blue rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 capitalize transition-colors"
                  >
                    {u.role}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isSignUp && !isLocalMode && !isApiMode && (
            <>
              <button
                onClick={google}
                className="w-full bg-white text-gray-700 font-bold py-3 rounded-lg border border-gray-300 hover:bg-gray-50 transition-all flex items-center justify-center gap-3 shadow-sm"
              >
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="" className="w-5 h-5" />
                Sign in with Google
              </button>
              <div className="relative flex items-center justify-center">
                <div className="border-t border-gray-200 w-full absolute" />
                <span className="bg-white px-3 text-xs text-gray-400 font-medium relative z-10 uppercase tracking-wider">
                  Or continue with email
                </span>
              </div>
            </>
          )}

          <form onSubmit={submit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-bits-blue focus:border-transparent outline-none transition-all"
                placeholder="you@bits-pilani.ac.in"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-bits-blue focus:border-transparent outline-none transition-all"
                placeholder="••••••••"
                required={!isLocalMode}
                minLength={isLocalMode ? undefined : 6}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-bits-blue text-white font-bold py-3 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-70 flex items-center justify-center"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : isSignUp ? (
                'Create Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className={`text-center pt-2 ${isLocalMode || isApiMode ? 'hidden' : ''}`}>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
              }}
              className="text-sm text-bits-blue font-semibold hover:underline"
            >
              {isSignUp ? 'Already have an account? Sign In' : 'Need to set a password? Sign Up'}
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-gray-400">
          {isApiMode ? 'Accounts are created by the portal administrator.' : 'Protected by Supabase Auth.'} <br />
          Only authorized faculty and admins can access restricted areas.
        </div>
      </div>
    </div>
  );
};

export default Login;
