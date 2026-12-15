import { useEffect, useMemo, useState } from 'react';
import { FlaskConical, LogOut, Menu, User, X } from 'lucide-react';
import { isLocalMode } from './lib/mode';
import { resetLocalData } from './lib/localDb';
import { useAuth } from './AuthContext';
import {
  addCompany, addQuestion, addRecommendation, addResource,
  fetchCompanies, fetchExperiences, fetchQuestions, fetchRecommendations, fetchResources,
} from './lib/db';
import AdminPanel from './components/AdminPanel';
import Analytics from './components/Analytics';
import ChatWidget from './components/ChatWidget';
import Companies from './components/Companies';
import ContributorDashboard from './components/ContributorDashboard';
import FacultyPortal from './components/FacultyPortal';
import FacultyRecommendations from './components/FacultyRecommendations';
import Home from './components/Home';
import Login from './components/Login';
import QuestionBank from './components/QuestionBank';
import Resources from './components/Resources';
import type { Company, InterviewExperience, Question, Recommendation, Resource, View } from './types';

const App = () => {
  const { user, role, signOut } = useAuth();
  const [view, setView] = useState<View>('home');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [experiences, setExperiences] = useState<InterviewExperience[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<string | undefined>();
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    (async () => {
      const [q, r, c, rec, x] = await Promise.all([
        fetchQuestions(),
        fetchResources(),
        fetchCompanies(),
        fetchRecommendations(),
        fetchExperiences('approved'),
      ]);
      setQuestions(q);
      setResources(r);
      setCompanies(c);
      setRecommendations(rec);
      setExperiences(x);
    })();
  }, []);

  // After login, route admins/faculty to their portal.
  useEffect(() => {
    if (view === 'login' && user && role) setView(role === 'admin' ? 'admin' : role === 'faculty' ? 'faculty' : 'home');
  }, [view, user, role]);

  const go = (v: View) => {
    setView(v);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddQuestion = async (q: Question) => {
    const saved = await addQuestion(q);
    if (saved) setQuestions((qs) => [saved, ...qs]);
  };
  const handleAddResource = async (r: Resource) => {
    const saved = await addResource(r);
    if (saved) setResources((rs) => [saved, ...rs]);
  };
  const handleAddCompany = async (c: Company) => {
    const saved = await addCompany(c);
    if (saved) {
      setCompanies((cs) => [...cs, saved]);
      return saved;
    }
    return undefined;
  };
  const handleAddRecommendation = async (r: Recommendation) => {
    const saved = await addRecommendation(r);
    if (saved) setRecommendations((rs) => [saved, ...rs]);
  };

  const questionCounts = useMemo(
    () => questions.reduce<Record<string, number>>((acc, q) => ((acc[q.companyName] = (acc[q.companyName] || 0) + 1), acc), {}),
    [questions],
  );

  const navItems: { v: View; label: string; show: boolean }[] = [
    { v: 'home', label: 'Home', show: true },
    { v: 'questions', label: 'Questions', show: true },
    { v: 'resources', label: 'Resources', show: true },
    { v: 'companies', label: 'Companies', show: true },
    { v: 'recommendations', label: 'Faculty Recs', show: true },
    { v: 'admin', label: 'Admin', show: role === 'admin' },
    { v: 'faculty', label: 'Faculty Portal', show: role === 'faculty' },
    { v: 'contributor', label: 'My Contributions', show: role === 'contributor' },
  ];
  const navBtn = (v: View) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-all text-left ${
      view === v ? 'bg-blue-50 text-bits-blue' : 'text-gray-600 hover:bg-gray-50'
    }`;

  const denied = (who: string) => <div className="p-8 text-center text-red-600">Access Denied. {who} only.</div>;

  const renderView = () => {
    switch (view) {
      case 'questions':
        return (
          <QuestionBank questions={questions} companies={companies} initialCompany={selectedCompany} experiences={experiences} />
        );
      case 'resources':
        return <Resources resources={resources} />;
      case 'companies':
        return (
          <Companies
            companies={companies}
            questionCounts={questionCounts}
            onSelectCompany={(name) => {
              setSelectedCompany(name);
              go('questions');
            }}
          />
        );
      case 'analytics':
        return <Analytics questions={questions} />;
      case 'recommendations':
        return <FacultyRecommendations recommendations={recommendations} />;
      case 'login':
        return user ? null : <Login onLoginSuccess={() => go('home')} />;
      case 'admin':
        return role !== 'admin' ? (
          denied('Admins')
        ) : (
          <AdminPanel
            onAddQuestion={handleAddQuestion}
            onAddResource={handleAddResource}
            onAddRecommendation={handleAddRecommendation}
            onAddCompany={handleAddCompany}
            companies={companies}
          />
        );
      case 'faculty':
        return role !== 'faculty' ? denied('Faculty') : <FacultyPortal onAddRecommendation={handleAddRecommendation} />;
      case 'contributor':
        return role !== 'contributor' ? denied('Contributors') : <ContributorDashboard companies={companies} />;
      default:
        return <Home questionCount={questions.length} resourceCount={resources.length} onNavigate={go} />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900 flex flex-col selection:bg-bits-gold selection:text-white">
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3 cursor-pointer group" onClick={() => go('home')}>
              <img
                src="/BITS_Pilani-Logo.svg.png"
                alt="BITS Pilani"
                className="h-10 w-auto group-hover:scale-105 transition-transform"
              />
              <div className="flex flex-col">
                <span className="font-bold text-lg tracking-tight text-gray-900 leading-none">BITS Pilani</span>
                <span className="text-[10px] font-bold text-bits-gold uppercase tracking-widest">MBA Analytics Prep</span>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-1">
              {navItems
                .filter((n) => n.show)
                .map((n) => (
                  <button key={n.v} onClick={() => go(n.v)} className={navBtn(n.v)}>
                    {n.label}
                  </button>
                ))}
              <div className="h-6 w-px bg-gray-200 mx-2" />
              {user ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-gray-500 hidden lg:inline-block">
                    {user.email} ({role})
                  </span>
                  <button
                    onClick={() => {
                      void signOut();
                      go('home');
                    }}
                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                    title="Sign Out"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => go('login')}
                  className="px-4 py-2 rounded-lg text-sm font-bold bg-bits-blue text-white hover:bg-blue-800 transition-colors flex items-center gap-2"
                >
                  <User className="w-4 h-4" /> Login
                </button>
              )}
            </div>

            <button
              className="md:hidden p-2 text-gray-600 hover:bg-gray-50 rounded-lg"
              onClick={() => setMobileNav(!mobileNav)}
              aria-label="Toggle menu"
            >
              {mobileNav ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {mobileNav && (
          <div className="md:hidden border-t border-gray-100 bg-white px-4 py-3 flex flex-col gap-1 animate-in slide-in-from-top-2">
            {navItems
              .filter((n) => n.show)
              .map((n) => (
                <button key={n.v} onClick={() => go(n.v)} className={navBtn(n.v)}>
                  {n.label}
                </button>
              ))}
            <div className="border-t border-gray-100 my-2" />
            {user ? (
              <button
                onClick={() => {
                  void signOut();
                  go('home');
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 text-left flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" /> Sign out ({user.email})
              </button>
            ) : (
              <button
                onClick={() => go('login')}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-bits-blue text-white hover:bg-blue-800 transition-colors flex items-center gap-2"
              >
                <User className="w-4 h-4" /> Login
              </button>
            )}
          </div>
        )}
      </nav>

      {isLocalMode && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs">
          <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium">
              <FlaskConical className="w-4 h-4" />
              Local test mode: data is saved in this browser only.
            </span>
            <button
              onClick={() => {
                if (confirm('Reset all local data back to the sample data?')) {
                  resetLocalData();
                  void signOut();
                  window.location.reload();
                }
              }}
              className="font-bold underline hover:text-amber-700"
            >
              Reset local data
            </button>
          </div>
        </div>
      )}

      <main className="flex-grow">{renderView()}</main>

      <ChatWidget />

      <footer className="bg-gradient-to-r from-bits-dark to-bits-blue border-t border-gray-200 py-10 mt-auto text-white">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left flex items-center gap-3">
            <img src="/BITS_Pilani-Logo.svg.png" alt="BITS Pilani" className="h-8 w-auto" />
            <div>
              <span className="font-bold">BITS Pilani MBA Analytics Prep</span>
              <p className="text-blue-200 text-sm mt-1">© 2026-28 BITS Pilani MBA Placement Committee</p>
            </div>
          </div>
          <div className="flex gap-6 text-blue-200 text-sm">
            <a href="#" className="hover:text-bits-gold">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-bits-gold">
              Terms of Use
            </a>
            <a href="#" className="hover:text-bits-gold">
              Contact Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
