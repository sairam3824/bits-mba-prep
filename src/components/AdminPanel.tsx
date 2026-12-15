import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, BookOpen, Briefcase, CheckCircle2, ClipboardList, ExternalLink, User } from 'lucide-react';
import UploadPanel from './UploadPanel';
import { addUserRole, fetchExperiences, fetchQuestions, fetchUserRoles, updateExperience } from '../lib/db';
import { downloadText, hasHeaders, parseCSV, readFileAsText } from '../lib/csv';
import { LogoService } from '../lib/logo';
import { isApiMode } from '../lib/mode';
import {
  Difficulty, Subject, Topic,
  type Company, type InterviewExperience, type Question, type Recommendation, type Resource, type UploadResult, type UserRoleRow,
} from '../types';

type Tab = 'question' | 'resource' | 'recommendation' | 'users' | 'experience';

interface Props {
  onAddQuestion: (q: Question) => Promise<void>;
  onAddResource: (r: Resource) => Promise<void>;
  onAddRecommendation: (r: Recommendation) => Promise<void>;
  onAddCompany: (c: Company) => Promise<Company | undefined>;
  companies: Company[];
}

const inputCls =
  'w-full bg-white text-gray-900 border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-bits-blue focus:border-bits-blue outline-none transition-all text-sm shadow-sm hover:border-gray-400 placeholder-gray-400';
const labelCls = 'block text-xs font-bold uppercase tracking-wide text-gray-500 mb-1.5 ml-1';
const submitCls = 'w-full bg-bits-blue text-white font-bold py-3 px-6 rounded-lg hover:bg-blue-800 transition-all shadow-md';

const Req = () => <span className="text-red-500">*</span>;
const Field = ({ label, className = 'space-y-1.5', children }: { label: ReactNode; className?: string; children: ReactNode }) => (
  <div className={className}>
    <label className={labelCls}>{label}</label>
    {children}
  </div>
);

const Q_HEADERS = ['Company', 'Domain', 'Role', 'Topic', 'Difficulty', 'Question', 'Ideal_Approach', 'Asked_In_BITS'];
const R_HEADERS = ['Title', 'URL', 'Description', 'Category', 'Source', 'Duration'];
const REC_HEADERS = ['Faculty Name', 'Title', 'URL', 'Description', 'Subject', 'Goal', 'Expected Learning', 'Remarks', 'Time Estimate'];
const U_HEADERS = ['Email', 'Role', 'Auth Provider', 'Name'];
const INSTITUTE_DOMAIN = '@pilani.bits-pilani.ac.in';

const AdminPanel = ({ onAddQuestion, onAddResource, onAddRecommendation, onAddCompany, companies }: Props) => {
  const [tab, setTab] = useState<Tab>('question');
  const [users, setUsers] = useState<UserRoleRow[]>([]);
  const [pending, setPending] = useState<InterviewExperience[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');

  // question form
  const [qCompany, setQCompany] = useState('');
  const [qDomain, setQDomain] = useState('');
  const [qRole, setQRole] = useState('');
  const [qTopic, setQTopic] = useState<string>(Topic.General);
  const [qDifficulty, setQDifficulty] = useState<string>(Difficulty.Medium);
  const [qText, setQText] = useState('');
  const [qApproach, setQApproach] = useState('');
  const [qBits, setQBits] = useState(false);
  // resource form
  const [rTitle, setRTitle] = useState('');
  const [rUrl, setRUrl] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rCategory, setRCategory] = useState('General');
  const [rSource, setRSource] = useState('');
  // recommendation form
  const [recTitle, setRecTitle] = useState('');
  const [recFaculty, setRecFaculty] = useState('');
  const [recUrl, setRecUrl] = useState('');
  const [recSubject, setRecSubject] = useState<string>(Subject.Python);
  const [recDesc, setRecDesc] = useState('');
  const [recGoal, setRecGoal] = useState('');
  const [recLearning, setRecLearning] = useState('');
  const [recRemarks, setRecRemarks] = useState('');
  const [recTime, setRecTime] = useState('');
  // user form
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState('student');
  const [uProvider, setUProvider] = useState('google');
  const [uName, setUName] = useState('');
  const [uPassword, setUPassword] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadPending = useCallback(async () => setPending(await fetchExperiences('pending')), []);
  const loadUsers = useCallback(async () => setUsers(await fetchUserRoles()), []);

  useEffect(() => {
    if (tab === 'experience') void loadPending();
    if (tab === 'users') void loadUsers();
  }, [tab, loadPending, loadUsers]);

  /* ---------- review queue ---------- */
  const approve = async (id: string) => {
    await updateExperience(id, { status: 'approved' });
    setPending((p) => p.filter((x) => x.id !== id));
    alert('Experience Published! 🚀');
  };
  const reject = async () => {
    if (!rejectId || !rejectReason.trim()) return;
    const ok = await updateExperience(rejectId, { status: 'rejected', rejectionReason: rejectReason });
    if (ok) {
      setPending((p) => p.filter((x) => x.id !== rejectId));
      setRejectOpen(false);
      setRejectReason('');
      setRejectId(null);
      alert('Feedback sent to contributor. They can now edit & resubmit.');
    } else alert('Failed to submit rejection.');
  };

  /* ---------- single-entry forms ---------- */
  const submitQuestion = async (e: FormEvent) => {
    e.preventDefault();
    let companyId = '';
    let companyName = qCompany;
    const existing = companies.find((c) => c.name === qCompany);
    if (existing) {
      companyId = existing.id;
      companyName = existing.name;
    } else {
      try {
        const created = await onAddCompany({
          id: '',
          name: qCompany,
          sector: qDomain || 'General',
          logo: await LogoService.getLogoUrl(qCompany),
          description: 'Added via Admin Panel.',
          roles: qRole ? [qRole] : [],
        });
        if (!created) {
          alert('Failed to create company.');
          return;
        }
        companyId = created.id;
        companyName = created.name;
      } catch (err) {
        console.error('Error creating company:', err);
        alert('Error creating company.');
        return;
      }
    }
    await onAddQuestion({
      id: `q_admin_${Date.now()}`,
      companyId,
      companyName,
      domain: qDomain || 'General',
      role: qRole || 'General',
      topic: qTopic,
      difficulty: qDifficulty,
      text: qText,
      idealApproach: qApproach,
      askedInBITS: qBits,
      frequency: 1,
    });
    flash('Question added successfully!');
    setQCompany('');
    setQDomain('');
    setQRole('');
    setQTopic(Topic.General);
    setQDifficulty(Difficulty.Medium);
    setQText('');
    setQApproach('');
    setQBits(false);
  };

  const submitResource = async (e: FormEvent) => {
    e.preventDefault();
    await onAddResource({
      id: `r_admin_${Date.now()}`,
      title: rTitle,
      url: rUrl,
      description: rDesc,
      category: rCategory,
      source: rSource,
      duration: '',
    });
    flash('Resource added successfully!');
    setRTitle('');
    setRUrl('');
    setRDesc('');
    setRCategory('General');
    setRSource('');
  };

  const submitRecommendation = async (e: FormEvent) => {
    e.preventDefault();
    await onAddRecommendation({
      id: `rec_admin_${Date.now()}`,
      facultyName: recFaculty,
      date: new Date().toLocaleDateString(),
      title: recTitle,
      url: recUrl || undefined,
      description: recDesc,
      subject: recSubject,
      goal: recGoal,
      expectedLearning: recLearning,
      remarks: recRemarks || undefined,
      timeToComplete: recTime || undefined,
    });
    flash('Recommendation added successfully!');
    setRecTitle('');
    setRecFaculty('');
    setRecUrl('');
    setRecDesc('');
    setRecGoal('');
    setRecLearning('');
    setRecRemarks('');
    setRecTime('');
  };

  const submitUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!isApiMode && uProvider === 'google' && !uEmail.endsWith(INSTITUTE_DOMAIN) && !uEmail.endsWith('@gmail.com')) {
      alert(`Google Login requires a ${INSTITUTE_DOMAIN} or @gmail.com email address.`);
      return;
    }
    const { error, temporaryPassword } = await addUserRole({
      email: uEmail,
      role: uRole as UserRoleRow['role'],
      auth_provider: uProvider as UserRoleRow['auth_provider'],
      full_name: uName,
      password: uPassword || undefined,
    });
    if (error) alert('Error adding user: ' + error);
    else {
      if (temporaryPassword)
        alert(`User created. Temporary password for ${uEmail} (shown once; pass it on securely):\n\n${temporaryPassword}`);
      flash('User added to whitelist successfully!');
      setUEmail('');
      setUName('');
      setUPassword('');
      void loadUsers();
    }
  };

  /* ---------- bulk CSV upload ---------- */
  const badHeaders = (rows: string[][], expected: string[]): UploadResult => ({
    success: 0,
    failed: rows.length - 1,
    errors: [`Invalid CSV Format. Expected headers: ${expected.join(', ')}. Found: ${rows[0].join(', ')}`],
  });

  const bulkQuestions = async (rows: string[][]): Promise<UploadResult> => {
    if (rows.length < 2) return { success: 0, failed: 0, errors: ['File is empty or missing header row'] };
    if (!hasHeaders(rows[0], Q_HEADERS)) return badHeaders(rows, Q_HEADERS);
    const body = rows.slice(1);
    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    // Resolve or create every company referenced in the file first.
    const companyMap = new Map<string, Company>();
    const names = Array.from(new Set(body.map((r) => r[0]?.trim()).filter(Boolean)));
    for (const name of names) {
      const existing = companies.find((c) => c.name === name);
      if (existing) {
        companyMap.set(name, existing);
        continue;
      }
      const first = body.find((r) => r[0]?.trim() === name);
      const sector = first?.[1]?.trim() || 'General';
      const role = first?.[2]?.trim() || '';
      try {
        const created = await onAddCompany({
          id: '',
          name,
          sector,
          logo: await LogoService.getLogoUrl(name),
          description: 'Added via Bulk Upload.',
          roles: role ? [role] : [],
        });
        if (created) companyMap.set(name, created);
        else errors.push(`Failed to create company: ${name}`);
      } catch (err) {
        errors.push(`Error creating company ${name}: ${(err as Error).message}`);
      }
    }

    const existingQs = await fetchQuestions();
    const seen = new Set(existingQs.map((q) => `${q.companyName.toLowerCase().trim()}|${q.text.toLowerCase().trim()}`));

    for (let i = 0; i < body.length; i++) {
      const row = body[i];
      const line = i + 2;
      if (row.length < 6) {
        failed++;
        if (row.length > 0) errors.push(`Line ${line}: Not enough fields (found ${row.length}, expected min 6).`);
        continue;
      }
      try {
        const name = row[0]?.trim();
        const text = row[5]?.trim();
        if (!text) throw new Error("Missing 'Question' text.");
        const key = `${name.toLowerCase()}|${text.toLowerCase()}`;
        if (seen.has(key)) continue; // skip duplicate
        const company = companyMap.get(name);
        if (!company) throw new Error(`Company '${name}' could not be found or created.`);
        await onAddQuestion({
          id: `q_bulk_${Date.now()}_${i}`,
          companyId: company.id,
          companyName: name || 'Unknown',
          domain: row[1] || 'General',
          role: row[2] || 'General',
          topic: (Object.values(Topic) as string[]).includes(row[3]) ? row[3] : Topic.General,
          difficulty: ['Easy', 'Medium', 'Hard'].includes(row[4]) ? row[4] : 'Medium',
          text,
          idealApproach: row[6] || '',
          askedInBITS: ['yes', 'true'].includes((row[7] || '').toLowerCase()),
          frequency: 1,
        });
        seen.add(key);
        success++;
      } catch (err) {
        failed++;
        errors.push(`Line ${line}: ${(err as Error).message}`);
      }
    }
    return { success, failed, errors };
  };

  const bulkResources = async (rows: string[][]): Promise<UploadResult> => {
    if (rows.length < 2) return { success: 0, failed: 0, errors: ['File is empty or missing header row'] };
    if (!hasHeaders(rows[0], R_HEADERS)) return badHeaders(rows, R_HEADERS);
    let success = 0;
    let failed = 0;
    const errors: string[] = [];
    for (const [i, row] of rows.slice(1).entries()) {
      const line = i + 2;
      if (row.length < 3) {
        failed++;
        if (row.length > 0) errors.push(`Line ${line}: Not enough fields (found ${row.length}, expected min 3).`);
        continue;
      }
      try {
        if (!row[0]) throw new Error("Missing 'Title'.");
        if (!row[1]) throw new Error("Missing 'URL'.");
        await onAddResource({
          id: `r_bulk_${Date.now()}_${i}`,
          title: row[0],
          url: row[1],
          description: row[2] || '',
          category: row[3] || 'General',
          source: row[4] || 'External',
          duration: row[5] || 'Self-paced',
        });
        success++;
      } catch (err) {
        failed++;
        errors.push(`Line ${line}: ${(err as Error).message}`);
      }
    }
    return { success, failed, errors };
  };

  const bulkRecommendations = async (rows: string[][]): Promise<UploadResult> => {
    if (rows.length < 2) return { success: 0, failed: 0, errors: ['File is empty'] };
    if (!hasHeaders(rows[0], REC_HEADERS))
      return { success: 0, failed: rows.length - 1, errors: [`Invalid Headers. Expected: ${REC_HEADERS.join(', ')}`] };
    let success = 0;
    let failed = 0;
    const errors: string[] = [];
    for (const [i, row] of rows.slice(1).entries()) {
      try {
        if (row.length < 7) throw new Error('Missing required fields');
        await onAddRecommendation({
          id: `rec_bulk_${Date.now()}_${i}`,
          facultyName: row[0],
          date: new Date().toLocaleDateString(),
          title: row[1],
          url: row[2] || undefined,
          description: row[3],
          subject: (Object.values(Subject) as string[]).includes(row[4]) ? row[4] : Subject.Python,
          goal: row[5],
          expectedLearning: row[6],
          remarks: row[7] || undefined,
          timeToComplete: row[8] || undefined,
        });
        success++;
      } catch (err) {
        failed++;
        errors.push(`Line ${i + 2}: ${(err as Error).message}`);
      }
    }
    return { success, failed, errors };
  };

  const bulkUsers = async (rows: string[][]): Promise<UploadResult> => {
    if (rows.length < 2) return { success: 0, failed: 0, errors: ['File is empty'] };
    if (!hasHeaders(rows[0], U_HEADERS))
      return { success: 0, failed: rows.length - 1, errors: [`Invalid Headers. Expected: ${U_HEADERS.join(', ')}`] };
    let success = 0;
    let failed = 0;
    const errors: string[] = [];
    const temps: string[] = [];
    for (const [i, row] of rows.slice(1).entries()) {
      try {
        if (row.length < 3) throw new Error('Missing required fields');
        const email = row[0]?.trim();
        const role = row[1]?.trim().toLowerCase();
        const provider = row[2]?.trim().toLowerCase();
        const name = row[3]?.trim();
        if (!['admin', 'faculty', 'student', 'contributor'].includes(role)) throw new Error(`Invalid role: ${role}`);
        if (!['google', 'local'].includes(provider)) throw new Error(`Invalid provider: ${provider}`);
        if (!isApiMode && provider === 'google' && !email.endsWith(INSTITUTE_DOMAIN))
          throw new Error(`Google provider requires ${INSTITUTE_DOMAIN} email`);
        const { error, temporaryPassword } = await addUserRole({
          email,
          role: role as UserRoleRow['role'],
          auth_provider: provider as UserRoleRow['auth_provider'],
          full_name: name,
          password: row[4]?.trim() || undefined,
        });
        if (error) throw new Error(error);
        if (temporaryPassword) temps.push(`${email}: ${temporaryPassword}`);
        success++;
      } catch (err) {
        failed++;
        errors.push(`Line ${i + 2}: ${(err as Error).message}`);
      }
    }
    void loadUsers();
    if (temps.length)
      alert(`Temporary passwords (shown once; pass them on securely):\n\n${temps.join('\n')}`);
    return { success, failed, errors };
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setProgress(10);
    setResult(null);
    try {
      const text = await readFileAsText(file);
      setProgress(30);
      const rows = parseCSV(text);
      setProgress(50);
      const res =
        tab === 'question'
          ? await bulkQuestions(rows)
          : tab === 'resource'
            ? await bulkResources(rows)
            : tab === 'recommendation'
              ? await bulkRecommendations(rows)
              : await bulkUsers(rows);
      setProgress(100);
      setResult(res);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      console.error(err);
      setResult({ success: 0, failed: 1, errors: ['Failed to read or parse file: ' + (err as Error).message] });
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = () => {
    const map: Record<string, [string[], string]> = {
      question: [Q_HEADERS, 'questions_template.csv'],
      resource: [R_HEADERS, 'resources_template.csv'],
      recommendation: [REC_HEADERS, 'recommendations_template_admin.csv'],
      users: [U_HEADERS, 'users_template.csv'],
    };
    const [headers, filename] = map[tab] ?? map.users;
    if (tab === 'users' && isApiMode) {
      downloadText([...headers, 'Password'].join(',') + '\n', filename);
      return;
    }
    downloadText(headers.join(',') + '\n', filename);
  };

  const exportQuestionBank = async () => {
    const qs = await fetchQuestions();
    const esc = (s: string) => `"${(s || '').replace(/"/g, '""')}"`;
    const csv = [
      Q_HEADERS.join(','),
      ...qs.map((q) =>
        [esc(q.companyName), esc(q.domain), esc(q.role), esc(q.topic), esc(String(q.difficulty)), esc(q.text), esc(q.idealApproach), q.askedInBITS ? 'Yes' : 'No'].join(','),
      ),
    ].join('\n');
    downloadText(csv, `BITS_Question_Bank_Export_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  /* ---------- render ---------- */
  const tabBtn = (t: Tab, icon: ReactNode, label: ReactNode) => (
    <button
      key={t}
      onClick={() => {
        setTab(t);
        setResult(null);
      }}
      className={`px-4 py-2 rounded-md text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
        tab === t ? 'bg-white text-bits-blue shadow-sm ring-1 ring-black/5' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
      }`}
    >
      {icon} {label}
    </button>
  );

  const headerTitle: Record<Tab, string> = {
    question: 'New Interview Question',
    resource: 'New Curated Resource',
    recommendation: 'New Faculty Recommendation',
    users: 'Add New User',
    experience: 'Review Pending Experiences',
  };
  const headerIcon: Record<Tab, ReactNode> = {
    question: <Briefcase className="w-5 h-5 text-bits-blue" />,
    resource: <BookOpen className="w-5 h-5 text-bits-blue" />,
    recommendation: <User className="w-5 h-5 text-bits-blue" />,
    users: <User className="w-5 h-5 text-bits-blue" />,
    experience: <ClipboardList className="w-5 h-5 text-bits-blue" />,
  };
  const itemLabel: Record<Tab, string> = {
    question: 'questions',
    resource: 'resources',
    recommendation: 'recommendations',
    users: 'users',
    experience: 'items',
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 border-b border-gray-200 pb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Content Management</h2>
          <p className="text-gray-500 mt-2 text-sm">Manage the interview database and learning resources for the cohort.</p>
        </div>
        <div className="bg-gray-100 p-1 rounded-lg border border-gray-200 shadow-inner inline-flex shrink-0 overflow-x-auto max-w-full">
          {tabBtn('question', <Briefcase className="w-4 h-4" />, 'Questions')}
          {tabBtn('resource', <BookOpen className="w-4 h-4" />, 'Resources')}
          {tabBtn('recommendation', <User className="w-4 h-4" />, 'Recommendations')}
          {tabBtn('users', <User className="w-4 h-4" />, 'Users')}
          {tabBtn(
            'experience',
            <ClipboardList className="w-4 h-4" />,
            <>
              Review Queue
              {pending.length > 0 && (
                <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{pending.length}</span>
              )}
            </>,
          )}
        </div>
      </div>

      {toast && (
        <div className="mb-6 p-4 bg-green-50 text-green-800 rounded-lg border border-green-200 flex items-center gap-3 shadow-sm animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 text-green-600" />
          <span className="font-medium">{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ring-1 ring-black/5">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex justify-between items-center">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                {headerIcon[tab]}
                {headerTitle[tab]}
              </h3>
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                {tab === 'experience' ? 'Review Mode' : 'Entry Form'}
              </span>
            </div>
            <div className="p-6 md:p-8">
              {tab === 'question' && (
                <form onSubmit={submitQuestion} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Field label="Company Name">
                      <input
                        list="companies"
                        value={qCompany}
                        onChange={(e) => setQCompany(e.target.value)}
                        className={inputCls}
                        placeholder="e.g. Google"
                        required
                      />
                      <datalist id="companies">
                        {companies.map((c) => (
                          <option key={c.id} value={c.name} />
                        ))}
                      </datalist>
                    </Field>
                    <Field label="Domain">
                      <input value={qDomain} onChange={(e) => setQDomain(e.target.value)} className={inputCls} placeholder="e.g. Finance" />
                    </Field>
                    <Field label="Role">
                      <input value={qRole} onChange={(e) => setQRole(e.target.value)} className={inputCls} placeholder="e.g. Product Manager" />
                    </Field>
                    <Field label="Difficulty">
                      <select value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value)} className={inputCls}>
                        {Object.values(Difficulty).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Topic">
                      <select value={qTopic} onChange={(e) => setQTopic(e.target.value)} className={inputCls}>
                        {Object.values(Topic).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label={<>Question Text <Req /></>}>
                    <textarea
                      value={qText}
                      onChange={(e) => setQText(e.target.value)}
                      rows={3}
                      className={inputCls}
                      placeholder="Enter the full question text here..."
                      required
                    />
                  </Field>
                  <Field label="Ideal Approach (MBA Framework)">
                    <textarea
                      value={qApproach}
                      onChange={(e) => setQApproach(e.target.value)}
                      rows={4}
                      className={inputCls}
                      placeholder={'Example: Use the STAR method to explain...\n1. Situation...\n2. Task...'}
                    />
                    <p className="text-xs text-gray-400 mt-1">Provide a structured answer guide for students.</p>
                  </Field>
                  <div className="flex items-center gap-3 p-4 bg-blue-50/50 rounded-lg border border-blue-100/50 hover:bg-blue-50 transition-colors">
                    <input
                      type="checkbox"
                      id="bits"
                      checked={qBits}
                      onChange={(e) => setQBits(e.target.checked)}
                      className="w-5 h-5 text-bits-blue rounded border-gray-300 focus:ring-bits-blue cursor-pointer"
                    />
                    <label htmlFor="bits" className="text-sm font-medium text-gray-700 cursor-pointer select-none">
                      Verified: Asked in BITS Pilani Placements
                    </label>
                  </div>
                  <div className="pt-4 border-t border-gray-100">
                    <button type="submit" className={submitCls}>
                      Save Question to Bank
                    </button>
                  </div>
                </form>
              )}

              {tab === 'resource' && (
                <form onSubmit={submitResource} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Field label={<>Resource Title <Req /></>} className="md:col-span-2 space-y-1.5">
                      <input
                        value={rTitle}
                        onChange={(e) => setRTitle(e.target.value)}
                        className={inputCls}
                        placeholder="e.g. Complete Python Bootcamp"
                        required
                      />
                    </Field>
                    <Field label="Category">
                      <select value={rCategory} onChange={(e) => setRCategory(e.target.value)} className={inputCls}>
                        {['General', 'Python', 'SQL', 'Data Analytics', 'Product', 'Finance'].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Source / Provider">
                      <input value={rSource} onChange={(e) => setRSource(e.target.value)} className={inputCls} placeholder="e.g. Coursera, YouTube" />
                    </Field>
                    <Field label={<>URL <Req /></>} className="md:col-span-2 space-y-1.5">
                      <div className="relative">
                        <ExternalLink className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <input
                          type="url"
                          value={rUrl}
                          onChange={(e) => setRUrl(e.target.value)}
                          className={`${inputCls} pl-10`}
                          placeholder="https://..."
                          required
                        />
                      </div>
                    </Field>
                    <Field label="Description" className="md:col-span-2 space-y-1.5">
                      <textarea
                        value={rDesc}
                        onChange={(e) => setRDesc(e.target.value)}
                        rows={3}
                        className={inputCls}
                        placeholder="Brief description of what this resource covers..."
                        required
                      />
                    </Field>
                  </div>
                  <div className="pt-4 border-t border-gray-100">
                    <button type="submit" className={submitCls}>
                      Add Resource
                    </button>
                  </div>
                </form>
              )}

              {tab === 'recommendation' && (
                <form onSubmit={submitRecommendation} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Field label={<>Faculty Name <Req /></>}>
                      <input value={recFaculty} onChange={(e) => setRecFaculty(e.target.value)} className={inputCls} required />
                    </Field>
                    <Field label="Subject">
                      <select value={recSubject} onChange={(e) => setRecSubject(e.target.value)} className={inputCls}>
                        {Object.values(Subject).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={<>Title <Req /></>} className="md:col-span-2 space-y-1.5">
                      <input value={recTitle} onChange={(e) => setRecTitle(e.target.value)} className={inputCls} required />
                    </Field>
                    <Field label={<>Description <Req /></>} className="md:col-span-2 space-y-1.5">
                      <textarea value={recDesc} onChange={(e) => setRecDesc(e.target.value)} rows={2} className={inputCls} required />
                    </Field>
                    <Field label={<>Goal <Req /></>}>
                      <textarea value={recGoal} onChange={(e) => setRecGoal(e.target.value)} rows={2} className={inputCls} required />
                    </Field>
                    <Field label={<>Expected Learning <Req /></>}>
                      <textarea value={recLearning} onChange={(e) => setRecLearning(e.target.value)} rows={4} className={inputCls} required />
                    </Field>
                    <Field label="URL" className="md:col-span-2 space-y-1.5">
                      <div className="relative">
                        <ExternalLink className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <input
                          type="url"
                          value={recUrl}
                          onChange={(e) => setRecUrl(e.target.value)}
                          className={`${inputCls} pl-10`}
                          placeholder="https://..."
                        />
                      </div>
                    </Field>
                    <Field label="Remarks" className="md:col-span-2 space-y-1.5">
                      <textarea
                        value={recRemarks}
                        onChange={(e) => setRecRemarks(e.target.value)}
                        rows={2}
                        className={inputCls}
                        placeholder="Any additional notes or context..."
                      />
                    </Field>
                    <Field label="Time to Complete">
                      <input value={recTime} onChange={(e) => setRecTime(e.target.value)} className={inputCls} placeholder="e.g. 2 hours, 1 week" />
                    </Field>
                  </div>
                  <div className="pt-4 border-t border-gray-100">
                    <button type="submit" className={submitCls}>
                      Add Recommendation
                    </button>
                  </div>
                </form>
              )}

              {tab === 'users' && (
                <form onSubmit={submitUser} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Field label={<>Email Address <Req /></>} className="md:col-span-2 space-y-1.5">
                      <input
                        type="email"
                        value={uEmail}
                        onChange={(e) => setUEmail(e.target.value)}
                        className={inputCls}
                        placeholder="user@example.com"
                        required
                      />
                    </Field>
                    <Field label="Role">
                      <select value={uRole} onChange={(e) => setURole(e.target.value)} className={inputCls}>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="admin">Admin</option>
                        <option value="contributor">Contributor</option>
                      </select>
                    </Field>
                    {isApiMode ? (
                      <Field label="Initial Password (optional)">
                        <input
                          type="password"
                          value={uPassword}
                          onChange={(e) => setUPassword(e.target.value)}
                          className={inputCls}
                          placeholder="Leave empty to generate one"
                          minLength={8}
                          autoComplete="new-password"
                        />
                      </Field>
                    ) : (
                      <Field label="Auth Provider">
                        <select value={uProvider} onChange={(e) => setUProvider(e.target.value)} className={inputCls}>
                          <option value="google">Google (BITS Email)</option>
                          <option value="local">Local (Email/Pass)</option>
                        </select>
                      </Field>
                    )}
                    <Field label="Full Name (Optional)" className="md:col-span-2 space-y-1.5">
                      <input value={uName} onChange={(e) => setUName(e.target.value)} className={inputCls} placeholder="John Doe" />
                    </Field>
                  </div>
                  <div className="pt-4 border-t border-gray-100">
                    <button type="submit" className={submitCls}>
                      Add User to Whitelist
                    </button>
                  </div>
                </form>
              )}

              {tab === 'experience' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold text-gray-900">Pending Approvals</h2>
                    <button onClick={loadPending} type="button" className="text-bits-blue text-sm font-bold hover:underline">
                      Refresh
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                      <div className="text-2xl font-bold text-bits-blue">{pending.length}</div>
                      <div className="text-xs font-bold text-blue-600 uppercase tracking-wide">Pending Review</div>
                    </div>
                    <div className="bg-green-50 p-4 rounded-xl border border-green-100">
                      <div className="text-2xl font-bold text-green-600">0</div>
                      <div className="text-xs font-bold text-green-700 uppercase tracking-wide">Approved Today</div>
                    </div>
                    <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                      <div className="text-2xl font-bold text-orange-600">0</div>
                      <div className="text-xs font-bold text-orange-700 uppercase tracking-wide">Action Required</div>
                    </div>
                  </div>

                  {pending.length === 0 ? (
                    <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                      <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-green-500" />
                      <p>All caught up! No pending experiences.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pending.map((x) => (
                        <div key={x.id} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm ring-1 ring-black/5">
                          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
                            <div>
                              <h3 className="font-bold text-lg text-gray-900">
                                {x.companyName} <span className="text-gray-400 font-normal">for</span> {x.role}
                              </h3>
                              <div className="flex flex-wrap gap-3 text-xs text-gray-500 mt-1 items-center">
                                <span className="bg-gray-100 px-2 py-0.5 rounded flex items-center gap-1">
                                  Student: {x.studentName}
                                  {x.studentName !== 'Anonymous' && x.studentName.length > 0 && (
                                    <CheckCircle2 className="w-3 h-3 text-blue-500" />
                                  )}
                                </span>
                                <span className="bg-gray-100 px-2 py-0.5 rounded">{x.date}</span>
                                <span
                                  className={`px-2 py-0.5 rounded ${x.outcome === 'Offer' ? 'bg-green-100 text-green-700' : 'bg-gray-100'}`}
                                >
                                  {x.outcome}
                                </span>
                                {x.term && (
                                  <span className="bg-blue-50 text-blue-800 px-2 py-0.5 rounded border border-blue-100">{x.term}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                onClick={() => {
                                  setRejectId(x.id);
                                  setRejectOpen(true);
                                }}
                                type="button"
                                className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-100"
                              >
                                Request Changes / Reject
                              </button>
                              <button
                                onClick={() => approve(x.id)}
                                type="button"
                                className="px-3 py-1.5 text-xs font-bold text-white bg-green-500 hover:bg-green-600 rounded-lg shadow-sm transition-colors"
                              >
                                Approve &amp; Publish
                              </button>
                            </div>
                          </div>
                          <div className="bg-gray-50 p-4 rounded-lg text-sm text-gray-700 mb-4">
                            <strong>Overall Experience:</strong>
                            <p className="mt-1 text-gray-600 italic">"{x.overallExperience}"</p>
                          </div>
                          {x.roundsSnapshot && x.roundsSnapshot.length > 0 && (
                            <div className="mt-4 border-t border-gray-100 pt-4">
                              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Rounds Breakdown</h4>
                              <div className="grid gap-3">
                                {x.roundsSnapshot.map((r, ri) => (
                                  <div key={ri} className="bg-white border border-gray-200 p-3 rounded text-sm">
                                    <div className="flex justify-between mb-1">
                                      <span className="font-bold text-bits-blue">{r.type}</span>
                                      <span className="text-gray-400 text-xs">
                                        {r.difficulty} • {r.duration}
                                      </span>
                                    </div>
                                    {r.description && <p className="mb-2 text-gray-600">{r.description}</p>}
                                    {r.questions.length > 0 && (
                                      <ul className="list-disc list-inside text-gray-500 text-xs space-y-1 bg-gray-50 p-2 rounded">
                                        {r.questions.map((q, qi) => (
                                          <li key={qi}>{q.text}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          {tab !== 'experience' && (
            <UploadPanel
              itemLabel={itemLabel[tab]}
              uploading={uploading}
              progress={progress}
              result={result}
              inputRef={fileRef}
              onFile={onFile}
              onDismiss={() => setResult(null)}
              onTemplate={downloadTemplate}
              extra={
                tab === 'question' ? (
                  <button onClick={exportQuestionBank} className="mt-4 w-full text-xs font-bold text-bits-blue hover:underline text-center">
                    ⬇️ Download Current Question Bank (CSV)
                  </button>
                ) : undefined
              }
            />
          )}
          <div className="bg-gradient-to-br from-bits-dark to-gray-900 rounded-xl shadow-lg p-6 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white opacity-5 rounded-full blur-2xl" />
            <h3 className="font-bold text-lg mb-2 relative z-10">Admin Access</h3>
            <p className="text-sm text-gray-300 mb-4 relative z-10 leading-relaxed">
              You are currently logged in with administrator privileges. Changes made here directly affect the student dashboard.
            </p>
            <div className="text-xs text-gray-400 border-t border-gray-700/50 pt-4 flex justify-between items-center relative z-10">
              <span>Status</span>
              <span className="text-green-400 font-mono bg-green-400/10 px-2 py-1 rounded">Active</span>
            </div>
          </div>
        </div>
      </div>

      {tab === 'users' && (
        <div className="mt-12 animate-in fade-in slide-in-from-bottom-4">
          <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
            <User className="w-6 h-6 text-bits-blue" />
            Registered Users ({users.length})
          </h3>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    {['Email', 'Role', 'Provider', 'Name', 'Created At'].map((h) => (
                      <th key={h} className="px-6 py-4 font-bold text-gray-900">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                        No users found. Add one above.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-3 font-medium text-gray-900">{u.email}</td>
                        <td className="px-6 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                              u.role === 'admin'
                                ? 'bg-purple-100 text-purple-800'
                                : u.role === 'faculty'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-green-100 text-green-800'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-gray-500 capitalize">{u.auth_provider}</td>
                        <td className="px-6 py-3 text-gray-500">{u.full_name || '-'}</td>
                        <td className="px-6 py-3 text-gray-400 text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {rejectOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md mx-4 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              Request Changes
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Provide feedback to the student on why this submission needs updates. They will be able to edit and resubmit.
            </p>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 text-xs">
                {['Too vague', 'Formatting issues', 'Duplicate content', 'Add more questions'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRejectReason(r + ': ')}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-full border border-gray-200 transition-colors"
                  >
                    {r}
                  </button>
                ))}
              </div>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                className="w-full bg-white border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none"
                placeholder="e.g. Please add specific questions asked in the technical round..."
              />
              <div className="flex gap-3 pt-2">
                <button
                  onClick={reject}
                  disabled={!rejectReason.trim()}
                  className="flex-1 bg-red-600 text-white font-bold py-2.5 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  Send Feedback &amp; Reject
                </button>
                <button
                  onClick={() => {
                    setRejectOpen(false);
                    setRejectReason('');
                  }}
                  className="flex-1 bg-gray-100 text-gray-700 font-bold py-2.5 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
