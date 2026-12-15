import { useEffect, useState } from 'react';
import { BookOpen, Clock, ExternalLink, Search, Target, User } from 'lucide-react';
import Pagination from './Pagination';
import { Subject, type Recommendation } from '../types';

const PER_PAGE = 6;

const FacultyRecommendations = ({ recommendations }: { recommendations: Recommendation[] }) => {
  const [subject, setSubject] = useState<string>(Subject.Python);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const q = query.toLowerCase();
  const filtered = recommendations.filter(
    (r) =>
      r.subject === subject &&
      (q === '' ||
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.facultyName || '').toLowerCase().includes(q) ||
        (r.goal || '').toLowerCase().includes(q) ||
        (r.expectedLearning || '').toLowerCase().includes(q)),
  );
  const totalPages = Math.ceil(filtered.length / PER_PAGE);

  useEffect(() => {
    if (page > totalPages && totalPages > 0) setPage(totalPages);
  }, [page, totalPages]);

  const items = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const changePage = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-in fade-in">
      <div className="mb-8">
        <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Faculty Recommendations</h2>
        <p className="text-gray-500 mt-2 text-sm">Curated resources and practice sets from your professors.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-3 space-y-2">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 lg:sticky lg:top-24">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-2">Subjects</h3>
            <div className="space-y-1">
              {Object.values(Subject).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSubject(s);
                    setQuery('');
                    setPage(1);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-between group ${
                    subject === s ? 'bg-bits-blue text-white shadow-md' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <span>{s}</span>
                  {subject === s && <BookOpen className="w-4 h-4 opacity-80" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-9 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <h3 className="text-xl font-bold text-gray-900">{subject}</h3>
              <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">
                {filtered.length} Resources
              </span>
            </div>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search recommendations..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-bits-blue focus:border-bits-blue outline-none transition-all"
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-12 text-center">
              <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900">No recommendations found</h3>
              <p className="text-gray-500 text-sm mt-1">
                {query ? 'Try adjusting your search terms.' : 'Check back later for resources on this subject.'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6">
                {items.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow ring-1 ring-black/5"
                  >
                    <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-start gap-4 bg-gradient-to-r from-gray-50/50 to-white">
                      <div>
                        <h4 className="text-lg font-bold text-gray-900 leading-tight mb-1">{r.title}</h4>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" /> {r.facultyName}
                          </span>
                          <span>•</span>
                          <span>{r.date}</span>
                        </div>
                      </div>
                      {r.timeToComplete && (
                        <span className="flex items-center gap-1.5 text-xs font-semibold bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-100 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          {r.timeToComplete}
                        </span>
                      )}
                    </div>
                    <div className="p-6 space-y-6">
                      <p className="text-gray-600 text-sm leading-relaxed">{r.description}</p>
                      <div className="bg-amber-50/50 rounded-lg border border-amber-100 p-4 space-y-3">
                        <div>
                          <h5 className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-1 flex items-center gap-1">
                            <Target className="w-3.5 h-3.5" /> Goal
                          </h5>
                          <p className="text-sm text-gray-800 font-medium">{r.goal}</p>
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-amber-800 uppercase tracking-wide mb-1">Expected Learning</h5>
                          <p className="text-sm text-gray-700">{r.expectedLearning}</p>
                        </div>
                        {r.remarks && (
                          <div className="pt-2 border-t border-amber-200/50 mt-2">
                            <p className="text-xs text-amber-900/80 italic">
                              <span className="font-semibold not-italic">Note:</span> {r.remarks}
                            </p>
                          </div>
                        )}
                      </div>
                      {r.url && (
                        <div className="pt-2">
                          <a
                            href={r.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm font-bold text-bits-blue hover:text-blue-800 hover:underline transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                            View Resource
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={filtered.length}
                itemsPerPage={PER_PAGE}
                onPageChange={changePage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default FacultyRecommendations;
