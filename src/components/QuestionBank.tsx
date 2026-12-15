import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BarChart3, Briefcase, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Filter, User, X } from 'lucide-react';
import CompanyLogo from './CompanyLogo';
import ExperienceCard from './ExperienceCard';
import Pagination from './Pagination';
import type { Company, InterviewExperience, Question } from '../types';

/** Companies pinned to the top of lists, in this order. */
const PRIORITY = [
  'MiQ', 'HSBC', "Moody's", 'Accenture', 'Accenture Strategy', 'JPMorgan Chase', 'Amazon', 'Google', 'Microsoft',
  'Goldman Sachs', 'Morgan Stanley', 'McKinsey & Company', 'Boston Consulting Group', 'Bain & Company',
];

const byPriority = (a: string, b: string) => {
  const ia = PRIORITY.indexOf(a);
  const ib = PRIORITY.indexOf(b);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.localeCompare(b);
};

const groupBy = <T,>(items: T[], key: (t: T) => string) => {
  const out: Record<string, T[]> = {};
  for (const it of items) (out[key(it)] ??= []).push(it);
  return out;
};

interface AccordionProps {
  name: string;
  logo?: string;
  sector?: string;
  countLabel: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}

const CompanyAccordion = ({ name, logo, sector, countLabel, expanded, onToggle, children }: AccordionProps) => (
  <div
    className={`bg-white rounded-xl border transition-all duration-300 overflow-hidden group ${
      expanded ? 'shadow-lg border-bits-blue ring-1 ring-bits-blue/10' : 'shadow-sm border-gray-200 hover:shadow-md'
    }`}
  >
    <div
      onClick={onToggle}
      className="p-6 cursor-pointer flex items-center justify-between select-none bg-gradient-to-r from-white to-gray-50/30"
    >
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-white border border-gray-100 rounded-lg flex items-center justify-center p-1 shadow-sm overflow-hidden">
          <CompanyLogo url={logo} name={name} className="w-full h-full" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900">{name}</h3>
          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
            <span className="bg-blue-50 text-bits-blue px-2 py-0.5 rounded font-medium">{countLabel}</span>
            <span>•</span>
            <span>{sector || 'General'}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-bits-blue" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400 group-hover:text-gray-600" />
        )}
      </div>
    </div>
    {expanded && (
      <div className="border-t border-gray-100 bg-gray-50/50 animate-in slide-in-from-top-2 duration-200">{children}</div>
    )}
  </div>
);

const difficultyBadge = (d: string) =>
  d === 'Easy'
    ? 'text-green-700 bg-green-50 border-green-100'
    : d === 'Medium'
      ? 'text-yellow-700 bg-yellow-50 border-yellow-100'
      : 'text-red-700 bg-red-50 border-red-100';

const QUESTIONS_PER_COMPANY_PAGE = 5;

const CompanyQuestions = ({ questions, expanded }: { questions: Question[]; expanded: boolean }) => {
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!expanded) setPage(1);
  }, [expanded, questions]);
  const pages = Math.ceil(questions.length / QUESTIONS_PER_COMPANY_PAGE);
  const items = questions.slice((page - 1) * QUESTIONS_PER_COMPANY_PAGE, page * QUESTIONS_PER_COMPANY_PAGE);

  return (
    <>
      <div className="p-2 sm:p-4 space-y-3">
        {items.map((q) => (
          <div
            key={q.id}
            className="bg-white p-4 sm:p-5 rounded-lg border border-gray-200 shadow-sm hover:border-gray-300 transition-colors"
          >
            <div className="mb-3">
              <div className="flex flex-wrap gap-2 mb-2">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${difficultyBadge(String(q.difficulty))}`}
                >
                  {q.difficulty}
                </span>
                {q.askedInBITS && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-bits-gold text-white border border-yellow-600 shadow-sm">
                    BITS Pilani
                  </span>
                )}
              </div>
              <h4 className="text-base font-bold text-gray-900 leading-snug">{q.text}</h4>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500 font-medium mb-3 border-b border-gray-50 pb-3">
              <span className="flex items-center gap-1">
                <BarChart3 className="w-3 h-3" /> {q.topic}
              </span>
              <span className="flex items-center gap-1">
                <User className="w-3 h-3" /> {q.role}
              </span>
            </div>
            {q.idealApproach && (
              <details className="group/ans">
                <summary className="cursor-pointer text-bits-blue text-xs font-bold flex items-center gap-1.5 hover:text-blue-800 select-none list-none">
                  <span>View Ideal Approach</span>
                  <ChevronDown className="w-3 h-3 group-open/ans:rotate-180 transition-transform" />
                </summary>
                <div className="mt-3 p-4 bg-blue-50/30 rounded-lg border border-blue-100/50 text-gray-800 text-sm leading-relaxed">
                  <div className="flex gap-2">
                    <span className="text-base shrink-0">💡</span>
                    <div className="whitespace-pre-wrap">{q.idealApproach}</div>
                  </div>
                </div>
              </details>
            )}
          </div>
        ))}
      </div>
      {questions.length > QUESTIONS_PER_COMPANY_PAGE && (
        <div className="px-4 pb-4 flex justify-center">
          <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-gray-200 shadow-sm">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPage((p) => Math.max(1, p - 1));
              }}
              disabled={page === 1}
              className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4 text-gray-600" />
            </button>
            <span className="text-xs font-medium text-gray-600 px-2">
              Page {page} of {pages}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPage((p) => Math.min(pages, p + 1));
              }}
              disabled={page === pages}
              className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

const PerPageSelect = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <div className="flex items-center gap-2">
    <span className="text-xs text-gray-500 hidden sm:inline">Companies per page:</span>
    <select
      className="border border-gray-300 rounded-lg px-2 py-1 text-sm focus:outline-none bg-white text-gray-900 shadow-sm"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      <option value="5">5</option>
      <option value="10">10</option>
      <option value="20">20</option>
    </select>
  </div>
);

interface Props {
  questions: Question[];
  companies: Company[];
  initialCompany?: string;
  experiences: InterviewExperience[];
}

const QuestionBank = ({ questions, companies, initialCompany, experiences }: Props) => {
  const [tab, setTab] = useState<'questions' | 'experiences'>('questions');
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState(initialCompany || 'All');
  const [topic, setTopic] = useState('All');
  const [bitsOnly, setBitsOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [showFilters, setShowFilters] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (initialCompany) setCompany(initialCompany);
  }, [initialCompany]);

  const topics = useMemo(
    () => ['All', ...Array.from(new Set(questions.map((q) => q.topic).filter(Boolean))).sort()],
    [questions],
  );
  const companyNames = useMemo(
    () => ['All', ...Array.from(new Set(companies.map((c) => c.name))).sort(byPriority)],
    [companies],
  );
  const findCompany = (name: string) => companies.find((c) => c.name === name);

  const s = search.toLowerCase();
  const filteredQs = useMemo(
    () =>
      questions.filter(
        (q) =>
          (q.text.toLowerCase().includes(s) || q.companyName.toLowerCase().includes(s)) &&
          (company === 'All' || q.companyName === company) &&
          (topic === 'All' || q.topic === topic) &&
          (!bitsOnly || q.askedInBITS),
      ),
    [questions, s, company, topic, bitsOnly],
  );
  const qGroups = useMemo(() => groupBy(filteredQs, (q) => q.companyName), [filteredQs]);
  const qCompanies = useMemo(() => Object.keys(qGroups).sort(byPriority), [qGroups]);

  const filteredXs = useMemo(
    () =>
      experiences.filter(
        (x) =>
          (company === 'All' || x.companyName === company) &&
          (x.studentName.toLowerCase().includes(s) ||
            x.companyName.toLowerCase().includes(s) ||
            x.role.toLowerCase().includes(s)),
      ),
    [experiences, company, s],
  );
  const xGroups = useMemo(() => groupBy(filteredXs, (x) => x.companyName), [filteredXs]);
  const xCompanies = useMemo(() => Object.keys(xGroups).sort(byPriority), [xGroups]);

  const list = tab === 'questions' ? qCompanies : xCompanies;
  const totalPages = Math.ceil(list.length / perPage);
  const pageCompanies = list.slice((page - 1) * perPage, page * perPage);

  const changePage = (p: number) => {
    setPage(p);
    setExpanded(null);
  };
  const toggle = (name: string) => setExpanded((cur) => (cur === name ? null : name));
  const switchTab = (t: typeof tab) => {
    setTab(t);
    setPage(1);
    setExpanded(null);
  };
  const reset = () => {
    setSearch('');
    setCompany('All');
    setTopic('All');
    setBitsOnly(false);
    setPage(1);
  };
  const tabClass = (active: boolean) =>
    `px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${
      active ? 'bg-white text-bits-blue shadow-sm ring-1 ring-black/5' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
    }`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-bits-blue/10 rounded-lg">
            <Briefcase className="w-8 h-8 text-bits-blue" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Interview Questions</h2>
            <p className="text-gray-500">Practice with real questions asked by top recruiters.</p>
          </div>
        </div>
        <div className="bg-gray-100 p-1 rounded-lg border border-gray-200 shadow-inner flex shrink-0 self-start sm:self-auto">
          <button onClick={() => switchTab('experiences')} className={tabClass(tab === 'experiences')}>
            <User className="w-4 h-4" /> Experiences
          </button>
          <button onClick={() => switchTab('questions')} className={tabClass(tab === 'questions')}>
            <Briefcase className="w-4 h-4" /> Question Bank
          </button>
        </div>
      </div>

      <div className="lg:hidden mb-4">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`w-full flex items-center justify-center gap-2 font-medium py-3 rounded-lg shadow-sm transition-all ${
            showFilters ? 'bg-bits-blue text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Filter className="w-5 h-5" />
          {showFilters ? 'Hide Filters' : 'Show Filters'}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <aside
          className={`w-full lg:w-72 bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:sticky lg:top-24 transition-all duration-300 ease-in-out ${
            showFilters ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-gray-900 font-bold text-lg">
              <Filter className="w-5 h-5 text-bits-gold" />
              Filters
            </div>
            <button onClick={() => setShowFilters(false)} className="lg:hidden text-gray-400 hover:text-gray-600" aria-label="Close filters">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Search</label>
              <input
                type="text"
                placeholder={tab === 'experiences' ? 'Search student, role...' : 'Keywords...'}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none bg-white text-gray-900 shadow-sm"
              />
            </div>
            {tab === 'questions' && (
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Topic</label>
                <div className="relative">
                  <select
                    value={topic}
                    onChange={(e) => {
                      setTopic(e.target.value);
                      setPage(1);
                    }}
                    className="appearance-none w-full bg-white border border-gray-200 text-gray-700 py-2 pl-4 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-bits-blue/20 focus:border-bits-blue text-sm font-medium transition-all cursor-pointer hover:border-gray-300"
                  >
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        {t === 'All' ? 'All Topics' : t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-2">Company</label>
              <select
                value={company}
                onChange={(e) => {
                  setCompany(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none bg-white text-gray-900 shadow-sm"
              >
                {companyNames.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {tab === 'questions' && (
              <div className="pt-4 border-t border-gray-100">
                <label className="flex items-center gap-3 cursor-pointer group p-2 hover:bg-gray-50 rounded-lg transition-colors select-none">
                  <input
                    type="checkbox"
                    checked={bitsOnly}
                    onChange={(e) => {
                      setBitsOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="w-5 h-5 text-bits-blue rounded border-gray-300 focus:ring-bits-blue bg-white"
                  />
                  <span className="text-sm font-medium text-gray-700 group-hover:text-bits-blue transition-colors">
                    Asked in BITS Only
                  </span>
                </label>
              </div>
            )}
            <button onClick={reset} className="w-full text-sm text-gray-500 hover:text-gray-700 underline mt-2">
              Reset Filters
            </button>
          </div>
        </aside>

        <div className="flex-1 w-full">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
            <div className="text-sm text-gray-500">
              Found{' '}
              <span className="font-bold text-gray-900">{tab === 'questions' ? filteredQs.length : filteredXs.length}</span>{' '}
              {tab === 'questions' ? 'questions' : 'experiences'} across{' '}
              <span className="font-bold text-gray-900">{list.length}</span> companies
            </div>
            <PerPageSelect
              value={perPage}
              onChange={(n) => {
                setPerPage(n);
                setPage(1);
              }}
            />
          </div>

          {tab === 'experiences' ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              {pageCompanies.length > 0 ? (
                pageCompanies.map((name) => {
                  const c = findCompany(name);
                  return (
                    <CompanyAccordion
                      key={name}
                      name={name}
                      logo={c?.logo}
                      sector={c?.sector}
                      countLabel={`${xGroups[name].length} Experiences`}
                      expanded={expanded === name}
                      onToggle={() => toggle(name)}
                    >
                      <div className="p-4 space-y-4">
                        {xGroups[name].map((x) => (
                          <ExperienceCard key={x.id} experience={x} />
                        ))}
                      </div>
                    </CompanyAccordion>
                  );
                })
              ) : (
                <div className="text-center py-24 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 rounded-2xl border border-purple-100 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20" />
                  <div className="relative z-10 max-w-lg mx-auto px-6">
                    <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-full mb-6 shadow-md animate-bounce-slow">
                      <span className="text-4xl">🚀</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">Be the Trailblazer!</h3>
                    <p className="text-gray-600 mb-8 text-lg">
                      No interview experiences here yet. This is your chance to be the first and help the entire community!
                    </p>
                    <div className="bg-white/80 backdrop-blur-sm p-6 rounded-xl border border-white/50 shadow-sm text-left mx-auto max-w-sm">
                      <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <span className="text-bits-gold">⚡</span> How to Contribute:
                      </h4>
                      <ol className="space-y-4 text-sm text-gray-700">
                        <li className="flex gap-3">
                          <span className="flex-shrink-0 w-6 h-6 bg-indigo-100 text-indigo-700 font-bold rounded-full flex items-center justify-center text-xs">
                            1
                          </span>
                          <span>Log in to the portal using your BITS Email.</span>
                        </li>
                        <li className="flex gap-3">
                          <span className="flex-shrink-0 w-6 h-6 bg-purple-100 text-purple-700 font-bold rounded-full flex items-center justify-center text-xs">
                            2
                          </span>
                          <span>
                            Go to <strong>"My Contributions"</strong> and click <strong>"Add Experience"</strong>.
                          </span>
                        </li>
                        <li className="flex gap-3">
                          <span className="flex-shrink-0 w-6 h-6 bg-pink-100 text-pink-700 font-bold rounded-full flex items-center justify-center text-xs">
                            3
                          </span>
                          <span>Share your journey and help juniors ace their dream roles! 🌟</span>
                        </li>
                      </ol>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {pageCompanies.map((name) => {
                const c = findCompany(name);
                return (
                  <CompanyAccordion
                    key={name}
                    name={name}
                    logo={c?.logo}
                    sector={c?.sector}
                    countLabel={`${qGroups[name].length} Questions`}
                    expanded={expanded === name}
                    onToggle={() => toggle(name)}
                  >
                    <CompanyQuestions questions={qGroups[name]} expanded={expanded === name} />
                  </CompanyAccordion>
                );
              })}
              {pageCompanies.length === 0 && (
                <div className="text-center py-20 bg-white rounded-xl border border-gray-200 border-dashed">
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-50 rounded-full mb-4">
                    <Filter className="w-8 h-8 text-gray-300" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">No questions found</h3>
                  <p className="text-gray-500 mb-6 max-w-sm mx-auto mt-2">
                    Try adjusting your search or filters to find what you're looking for.
                  </p>
                  <button
                    onClick={reset}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium text-sm transition-colors"
                  >
                    Clear all filters
                  </button>
                </div>
              )}
            </div>
          )}

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={list.length}
            itemsPerPage={perPage}
            onPageChange={changePage}
          />
        </div>
      </div>
    </div>
  );
};

export default QuestionBank;
