import { useState, type FormEvent } from 'react';
import { AlertTriangle, Briefcase, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import Hint from './Hint';
import { addExperience, updateExperience } from '../lib/db';
import { Difficulty, type Company, type InterviewExperience, type Round } from '../types';

const TERMS = ['Summer Internship', 'Final Placement', 'Off-Campus', 'Winter Internship'];
const ROUND_TYPES = ['Online Test', 'Technical', 'HR', 'Case Study', 'Managerial', 'Group Discussion'];

const inputCls =
  'w-full bg-white text-gray-900 border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-bits-blue focus:border-bits-blue outline-none transition-all text-sm shadow-sm hover:border-gray-400 placeholder-gray-400';
const labelCls = 'block text-xs font-bold uppercase tracking-wide text-gray-500 mb-1.5 ml-1';

const titleCase = (s: string) => s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

interface Props {
  companies: Company[];
  contributorId?: string;
  onSuccess: () => void;
  onCancel: () => void;
  initialData?: InterviewExperience;
}

const StepBadge = ({ n }: { n: number }) => (
  <span className="w-8 h-8 rounded-full bg-bits-blue text-white flex items-center justify-center text-xs shadow-md">{n}</span>
);

const ExperienceForm = ({ companies, contributorId, onSuccess, onCancel, initialData }: Props) => {
  const isEdit = !!initialData;
  const [companyName, setCompanyName] = useState(initialData?.companyName || '');
  const [role, setRole] = useState(initialData?.role || '');
  const [studentName] = useState(initialData?.studentName || '');
  const [term, setTerm] = useState(initialData?.term || 'Summer Internship');
  const [outcome, setOutcome] = useState<string>(initialData?.outcome || 'Unknown');
  const [difficulty, setDifficulty] = useState<string>(initialData?.difficulty || Difficulty.Medium);
  const [overall, setOverall] = useState(initialData?.overallExperience || '');
  const [rounds, setRounds] = useState<Round[]>(
    initialData?.roundsSnapshot || [
      { id: '1', type: 'Online Test', difficulty: Difficulty.Medium, questions: [{ text: '' }] },
    ],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Company[]>([]);

  const onCompanyInput = (v: string) => {
    setCompanyName(v);
    setSuggestions(v ? companies.filter((c) => c.name.toLowerCase().includes(v.toLowerCase())).slice(0, 5) : []);
  };

  const updateRound = (i: number, patch: Partial<Round>) =>
    setRounds((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const addRound = () =>
    setRounds((rs) => [...rs, { id: String(Date.now()), type: 'Technical', difficulty: Difficulty.Medium, questions: [{ text: '' }] }]);
  const removeRound = (i: number) => setRounds((rs) => rs.filter((_, idx) => idx !== i));
  const addQ = (i: number) => updateRound(i, { questions: [...rounds[i].questions, { text: '' }] });
  const setQ = (i: number, qi: number, text: string) =>
    updateRound(i, { questions: rounds[i].questions.map((q, j) => (j === qi ? { text } : q)) });
  const removeQ = (i: number, qi: number) => updateRound(i, { questions: rounds[i].questions.filter((_, j) => j !== qi) });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const detailed = rounds.reduce((n, r) => n + r.questions.filter((q) => q.text.trim().length > 5).length, 0);
    if (detailed === 0) {
      setError('Wait! 🛑 Juniors need specific questions to practice. Please add at least one detailed question.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const match = companies.find((c) => c.name.toLowerCase() === companyName.toLowerCase());
      const payload: Omit<InterviewExperience, 'id'> = {
        companyId: match ? match.id : 'unknown_company',
        companyName,
        studentName: studentName || 'Anonymous',
        role: titleCase(role),
        term,
        date: new Date().toISOString(),
        difficulty,
        outcome,
        overallExperience: overall,
        questions: [],
        roundsSnapshot: rounds,
        status: 'pending',
        contributorId,
        rejectionReason: null,
      };
      const ok = isEdit && initialData?.id ? await updateExperience(initialData.id, payload) : await addExperience(payload);
      if (!ok) throw new Error('Failed to save experience.');
      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ring-1 ring-black/5 animate-in fade-in"
    >
      <div
        className={`px-6 py-6 border-b border-gray-100 text-center sm:text-left ${
          isEdit ? 'bg-orange-50' : 'bg-gradient-to-r from-bits-blue/10 to-white'
        }`}
      >
        <h3 className="font-bold text-gray-900 flex items-center gap-2 text-xl justify-center sm:justify-start">
          <Briefcase className={`w-6 h-6 ${isEdit ? 'text-orange-500' : 'text-bits-blue'}`} />
          {isEdit ? 'Fix & Resubmit your Story' : 'Share Your Success Story! 🚀'}
        </h3>
        <p className="text-sm text-gray-500 mt-1 font-medium italic">
          {isEdit
            ? 'Address the feedback below to get approved.'
            : '"The best way to predict your junior\'s future is to document your past."'}
        </p>
      </div>

      {isEdit && initialData?.rejectionReason && (
        <div className="mx-6 mt-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-red-800 uppercase mb-1">Changes Requested by Admin</h4>
            <p className="text-sm text-red-700 leading-relaxed">{initialData.rejectionReason}</p>
          </div>
        </div>
      )}

      <div className="p-6 md:p-8 space-y-10">
        {error && (
          <div className="p-4 bg-red-50 text-red-600 rounded-lg border border-red-100 flex items-center gap-3 font-bold animate-shake">
            <span className="text-xl">⚠️</span> {error}
          </div>
        )}

        {/* 1. Context */}
        <div className="bg-blue-50/30 p-6 rounded-2xl border border-blue-100/50">
          <h4 className="text-sm font-bold text-bits-blue uppercase tracking-widest mb-6 flex items-center gap-3 border-b border-bits-blue/10 pb-2">
            <StepBadge n={1} />
            Context &amp; Outcome
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2 relative">
              <label className={labelCls}>Company Name *</label>
              <input
                value={companyName}
                onChange={(e) => onCompanyInput(e.target.value)}
                className={inputCls}
                required
                placeholder="Start typing... (e.g. JPMorgan)"
                autoComplete="off"
              />
              {suggestions.length > 0 && (
                <div className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-xl mt-1 max-h-48 overflow-y-auto">
                  {suggestions.map((c) => (
                    <div
                      key={c.id}
                      className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-sm font-medium flex items-center gap-2"
                      onClick={() => {
                        setCompanyName(c.name);
                        setSuggestions([]);
                      }}
                    >
                      <img
                        src={c.logo}
                        className="w-4 h-4 rounded-full object-contain"
                        alt=""
                        onError={(ev) => (ev.currentTarget.style.display = 'none')}
                      />
                      {c.name}
                    </div>
                  ))}
                </div>
              )}
              <Hint>Use the suggestions to ensure your review is discoverable! 🎯</Hint>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Role Applied For *</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={inputCls}
                required
                placeholder="e.g. Associate Product Manager"
              />
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Term / Season</label>
              <select value={term} onChange={(e) => setTerm(e.target.value)} className={inputCls}>
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Final Verdict</label>
              <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className={`${inputCls} appearance-none`}>
                <option value="Offer">✅ Offer Received - You're Hired!</option>
                <option value="Rejected">❌ Rejected - A learning experience</option>
                <option value="Waitlisted">⏳ Waitlisted - Fingers crossed</option>
                <option value="Unknown">❓ Secret - Keeping it a mystery</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Perceived Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className={`${inputCls} appearance-none`}
              >
                {Object.values(Difficulty).map((d) => (
                  <option key={d} value={d}>
                    {d} (Be honest!)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 2. Rounds */}
        <div>
          <h4 className="text-sm font-bold text-gray-800 uppercase tracking-widest mb-6 flex items-center gap-3 border-b border-gray-100 pb-2">
            <StepBadge n={2} />
            The Rounds (Where the magic happened)
          </h4>
          <div className="space-y-8">
            {rounds.map((r, i) => (
              <div
                key={r.id ?? i}
                className="bg-white rounded-2xl p-6 border-2 border-gray-100 shadow-sm relative group hover:border-bits-blue transition-all duration-300 hover:shadow-lg"
              >
                <div className="absolute top-4 right-4 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => removeRound(i)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                    title="Remove Round"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 mb-6">
                  <span className="font-extrabold text-bits-blue/20 text-4xl italic select-none">#{i + 1}</span>
                  <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                    <div className="col-span-2">
                      <label className="text-[10px] font-bold uppercase text-gray-400 mb-1 block tracking-wider">Round Type</label>
                      <select
                        value={r.type}
                        onChange={(e) => updateRound(i, { type: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm font-bold text-gray-700 focus:ring-2 focus:ring-bits-blue outline-none transition-all"
                      >
                        {ROUND_TYPES.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-gray-400 mb-1 block tracking-wider">Duration</label>
                      <input
                        type="text"
                        placeholder="e.g. 1 hour"
                        value={r.duration || ''}
                        onChange={(e) => updateRound(i, { duration: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-gray-400 mb-1 block tracking-wider">Vibe</label>
                      <select
                        value={r.difficulty}
                        onChange={(e) => updateRound(i, { difficulty: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-bits-blue outline-none"
                      >
                        {Object.values(Difficulty).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="mb-6">
                  <label className="text-xs font-bold text-gray-700 mb-2 block">Tell the Story: What happened?</label>
                  <textarea
                    placeholder="E.g. They started with my summer internship project, then jumped into SQL window functions. They were really picky about performance optimization!"
                    value={r.description || ''}
                    onChange={(e) => updateRound(i, { description: e.target.value })}
                    rows={3}
                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-bits-blue focus:border-transparent outline-none shadow-inner"
                  />
                  <Hint color="yellow">Avoid generic comments. Share the specific topics or the 'Aha!' moments! 💡</Hint>
                </div>

                <div className="space-y-4 bg-gray-50/80 p-6 rounded-2xl border border-dashed border-gray-200">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-gray-800 block uppercase tracking-wider">
                      Questions Asked (The Gold Mine 💰)
                    </label>
                    <span className="text-[10px] font-bold text-bits-gold bg-white px-2 py-0.5 rounded shadow-sm">HIGH VALUE</span>
                  </div>
                  {r.questions.map((q, qi) => (
                    <div key={qi} className="relative flex gap-2 animate-in zoom-in-95 duration-200">
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder={
                            r.type === 'Online Test'
                              ? 'e.g. Find the longest palindromic substring...'
                              : 'e.g. Design a database schema for a ride-sharing app...'
                          }
                          value={q.text}
                          onChange={(e) => setQ(i, qi, e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-4 py-3 text-sm focus:border-bits-blue focus:ring-2 focus:ring-bits-blue/10 outline-none shadow-sm"
                        />
                        {q.text.length > 0 && q.text.length < 10 && (
                          <Hint color="pink">Help us out! A bit more detail makes this a pro-tip. ✍️</Hint>
                        )}
                      </div>
                      {r.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQ(i, qi)}
                          className="text-gray-300 hover:text-red-400 p-2"
                          aria-label="Remove question"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addQ(i)}
                    className="text-sm text-bits-blue hover:text-blue-700 font-bold flex items-center gap-2 py-2 px-4 bg-white rounded-lg shadow-sm border border-gray-100 hover:shadow transition-all w-fit mt-2"
                  >
                    <Plus className="w-4 h-4" /> Add Another Question
                  </button>
                  <Hint color="pink">
                    Don't just say "Asked SQL". Try: "Write a query to find students with GPA &gt; 9 using subqueries". 🚀
                  </Hint>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addRound}
            className="w-full py-5 mt-6 border-2 border-dashed border-bits-blue/30 rounded-2xl text-bits-blue font-bold hover:border-bits-blue hover:bg-blue-50/50 transition-all flex items-center justify-center gap-3 group"
          >
            <Plus className="w-6 h-6 group-hover:scale-125 transition-transform" /> Add Another Round
          </button>
        </div>

        {/* 3. Advice */}
        <div className="bg-gray-50/50 p-6 rounded-2xl border border-gray-200">
          <h4 className="text-sm font-bold text-gray-800 uppercase tracking-widest mb-6 flex items-center gap-3 border-b border-gray-200 pb-2">
            <StepBadge n={3} />
            The Secret Sauce 🧪
          </h4>
          <label className={labelCls}>Overall Prep Tips &amp; Advice</label>
          <textarea
            value={overall}
            onChange={(e) => setOverall(e.target.value)}
            rows={4}
            className={inputCls}
            placeholder="What's the one thing you wish someone told you before this interview? Focus on the culture? Brush up on Guesstimates? Be the mentor you needed!"
          />
          <Hint>Your advice could be the turning point for a junior. Make it count! 🌟</Hint>
        </div>

        <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row gap-4">
          <button
            type="submit"
            disabled={saving}
            className="sm:flex-[2] bg-bits-blue text-white font-bold py-5 px-10 rounded-2xl hover:bg-blue-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 disabled:opacity-70 flex justify-center items-center gap-3 text-lg order-1 sm:order-2"
          >
            {saving ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                {isEdit ? 'Resubmit for Review' : 'Publish Experience'}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-6 h-6" />
                {isEdit ? 'Submit Changes' : 'Publish Experience'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-5 px-8 border-2 border-gray-200 rounded-2xl font-bold text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all order-2 sm:order-1"
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
};

export default ExperienceForm;
