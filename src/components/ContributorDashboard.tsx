import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Plus } from 'lucide-react';
import ExperienceForm from './ExperienceForm';
import { useAuth } from '../AuthContext';
import { fetchContributorExperiences } from '../lib/db';
import type { Company, InterviewExperience } from '../types';

const ContributorDashboard = ({ companies }: { companies: Company[] }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<InterviewExperience[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<InterviewExperience | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setItems(await fetchContributorExperiences(user.id));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (creating || editing) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <ExperienceForm
          companies={companies}
          contributorId={user?.id}
          initialData={editing ?? undefined}
          onSuccess={() => {
            setCreating(false);
            setEditing(null);
            void load();
          }}
          onCancel={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      </div>
    );
  }

  const published = items.filter((x) => x.status === 'approved').length;
  const inReview = items.filter((x) => x.status === 'pending' || x.status === undefined).length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-8 border-b border-gray-200 pb-6">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900">My Contributions</h2>
          <p className="text-gray-500 mt-2">Share your interview journey and help juniors succeed.</p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="bg-bits-blue text-white px-6 py-3 rounded-lg font-bold shadow-md hover:bg-blue-800 transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-5 h-5" /> Share New Experience
        </button>
      </div>

      {!loading && items.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-2xl font-bold text-bits-blue">{items.length}</div>
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Contributions</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-2xl font-bold text-green-600">{published}</div>
            <div className="text-xs font-bold text-green-700 uppercase tracking-wide">Published</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-2xl font-bold text-orange-500">{inReview}</div>
            <div className="text-xs font-bold text-orange-600 uppercase tracking-wide">In Review</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-bits-gold to-yellow-500 opacity-20 rounded-bl-full" />
            <div className="text-2xl font-bold text-gray-900">Top 1%</div>
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Community Rank</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading your submissions...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Plus className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">No contributions yet</h3>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            Your insights are valuable! Click the button above to add your first interview experience.
          </p>
        </div>
      ) : (
        <div className="grid gap-6">
          {items.map((x) => (
            <div
              key={x.id}
              className={`bg-white p-6 rounded-xl shadow-sm border hover:shadow-md transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-4 group ${
                x.status === 'rejected' ? 'border-red-200 bg-red-50/10' : 'border-gray-200'
              }`}
            >
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-lg font-bold text-gray-900">
                    {x.companyName} - {x.role}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${
                      x.status === 'approved'
                        ? 'bg-green-100 text-green-700'
                        : x.status === 'rejected'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    {x.status || 'PENDING'}
                  </span>
                </div>
                <div className="flex gap-4 mt-2 text-sm text-gray-500">
                  <span>{x.date}</span>
                  {x.roundsSnapshot && <span>• {x.roundsSnapshot.length} Rounds</span>}
                  {x.term && <span>• {x.term}</span>}
                </div>
                {x.status === 'rejected' && x.rejectionReason && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-800 animate-in slide-in-from-top-1">
                    <p className="font-bold flex items-center gap-2 mb-1">
                      <CheckCircle2 className="w-4 h-4 text-red-600 rotate-180" />
                      Action Required
                    </p>
                    <p className="ml-6">{x.rejectionReason}</p>
                  </div>
                )}
              </div>
              <div className="flex gap-3">
                {x.status === 'rejected' && (
                  <button
                    onClick={() => setEditing(x)}
                    className="px-4 py-2 bg-red-600 text-white text-sm font-bold rounded-lg shadow-sm hover:bg-red-700 transition-colors flex items-center gap-2"
                  >
                    Fix &amp; Resubmit
                  </button>
                )}
                {x.status === 'approved' && (
                  <div className="text-gray-400 flex items-center gap-2">
                    <CheckCircle2 className="w-6 h-6 text-green-500" />
                    <span className="text-sm font-medium text-green-600">Live</span>
                  </div>
                )}
                {x.status === 'pending' && (
                  <div className="flex items-center gap-2 text-yellow-600 bg-yellow-50 px-3 py-1.5 rounded-lg border border-yellow-100">
                    <ClipboardList className="w-4 h-4" />
                    <span className="text-xs font-bold">In Review</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ContributorDashboard;
