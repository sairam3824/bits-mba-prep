import { useMemo, useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import Pagination from './Pagination';
import type { Resource } from '../types';

const CATEGORIES = ['All', 'Python', 'SQL', 'Data Analytics', 'Product', 'Finance'];

const badge = (category: string) =>
  category === 'Python'
    ? 'bg-yellow-100 text-yellow-800'
    : category === 'SQL'
      ? 'bg-blue-100 text-blue-800'
      : category === 'Product'
        ? 'bg-purple-100 text-purple-800'
        : 'bg-gray-100 text-gray-800';

const Resources = ({ resources }: { resources: Resource[] }) => {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const filtered = useMemo(
    () =>
      resources.filter((r) => {
        const inCat = category === 'All' || r.category === category;
        const q = query.toLowerCase();
        const match = r.title.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q);
        return inCat && match;
      }),
    [resources, category, query],
  );

  const totalPages = Math.ceil(filtered.length / perPage);
  const pageItems = filtered.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-in fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-green-100 rounded-lg">
          <BookOpen className="w-8 h-8 text-green-700" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Curated Learning Resources</h2>
          <p className="text-gray-500">Handpicked tutorials and courses for BITSians.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-col md:flex-row justify-between gap-4 items-center">
          <div className="flex overflow-x-auto w-full md:w-auto gap-2 pb-2 md:pb-0 scrollbar-hide">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all border ${
                  category === c
                    ? 'bg-bits-blue text-white border-bits-blue shadow-md'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <select
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none bg-white text-gray-900"
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={5}>Show 5</option>
              <option value={10}>Show 10</option>
              <option value={20}>Show 20</option>
            </select>
            <input
              type="text"
              placeholder="Search resources..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none w-full md:w-64 bg-white text-gray-900"
            />
          </div>
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-bold">
                <th className="px-6 py-4">Resource</th>
                <th className="px-6 py-4 w-1/5">Category</th>
                <th className="px-6 py-4 w-32 text-center">Source</th>
                <th className="px-6 py-4 w-24 text-center">Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pageItems.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50/80 transition-colors group">
                  <td className="px-6 py-5">
                    <h4 className="font-bold text-gray-900 mb-1 group-hover:text-bits-blue transition-colors text-base">
                      {r.title}
                    </h4>
                    <p className="text-sm text-gray-600 leading-relaxed line-clamp-2">{r.description}</p>
                    {r.duration && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded uppercase tracking-wide">
                          {r.duration}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wide ${badge(r.category)}`}
                    >
                      {r.category}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center text-sm text-gray-600 font-medium">{r.source}</td>
                  <td className="px-6 py-5 text-center">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-gray-50 hover:bg-bits-blue hover:text-white text-gray-400 transition-all border border-gray-200 group-hover:border-bits-blue"
                      title="Visit Resource"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-4">
        {pageItems.map((r) => (
          <div key={r.id} className="bg-white rounded-xl p-5 shadow-sm border border-gray-200">
            <div className="flex justify-between items-start mb-3">
              <span
                className={`inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${badge(r.category)}`}
              >
                {r.category}
              </span>
              <span className="text-xs text-gray-500 font-medium">{r.source}</span>
            </div>
            <h3 className="font-bold text-gray-900 text-lg mb-2 leading-tight">{r.title}</h3>
            <p className="text-sm text-gray-600 mb-4">{r.description}</p>
            <div className="flex justify-between items-center border-t border-gray-100 pt-4">
              <span className="text-xs text-gray-400 font-medium">{r.duration}</span>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-bold text-bits-blue flex items-center gap-1 hover:underline"
              >
                Visit Link <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {pageItems.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">No resources found matching your criteria.</p>
        </div>
      )}

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        totalItems={filtered.length}
        itemsPerPage={perPage}
        onPageChange={setPage}
      />
    </div>
  );
};

export default Resources;
