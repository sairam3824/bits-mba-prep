import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BookOpen, Briefcase, CheckCircle2 } from 'lucide-react';
import UploadPanel from './UploadPanel';
import { useAuth } from '../AuthContext';
import { downloadText, hasHeaders, parseCSV, readFileAsText } from '../lib/csv';
import { Subject, type Recommendation, type UploadResult } from '../types';

const inputCls =
  'w-full bg-white text-gray-900 border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-bits-blue focus:border-bits-blue outline-none transition-all text-sm shadow-sm hover:border-gray-400 placeholder-gray-400';
const labelCls = 'block text-xs font-bold uppercase tracking-wide text-gray-500 mb-1.5 ml-1';
const HEADERS = ['Title', 'URL', 'Description', 'Subject', 'Goal', 'Expected Learning', 'Remarks', 'Time Estimate'];

const Req = () => <span className="text-red-500">*</span>;

const FacultyPortal = ({ onAddRecommendation }: { onAddRecommendation: (r: Recommendation) => void }) => {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [subject, setSubject] = useState<string>(Subject.Python);
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('');
  const [learning, setLearning] = useState('');
  const [remarks, setRemarks] = useState('');
  const [time, setTime] = useState('');
  const [toast, setToast] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const facultyName = user?.email || 'Faculty Member';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onAddRecommendation({
      id: `rec_${Date.now()}`,
      facultyName,
      date: new Date().toLocaleDateString(),
      title,
      url: url || undefined,
      description,
      subject,
      goal,
      expectedLearning: learning,
      remarks: remarks || undefined,
      timeToComplete: time || undefined,
    });
    setToast('Resource recommended successfully!');
    setTitle('');
    setUrl('');
    setDescription('');
    setGoal('');
    setLearning('');
    setRemarks('');
    setTime('');
    setTimeout(() => setToast(''), 3000);
  };

  const processRows = (rows: string[][]): UploadResult => {
    if (rows.length < 2) return { success: 0, failed: 0, errors: ['File is empty or missing header row'] };
    if (!hasHeaders(rows[0], HEADERS))
      return { success: 0, failed: rows.length - 1, errors: [`Invalid CSV Format. Expected headers: ${HEADERS.join(', ')}`] };
    let success = 0;
    let failed = 0;
    const errors: string[] = [];
    rows.slice(1).forEach((row, i) => {
      const line = i + 2;
      if (row.length < 6) {
        failed++;
        if (row.length > 0) errors.push(`Line ${line}: Not enough fields.`);
        return;
      }
      try {
        if (!row[0]) throw new Error("Missing 'Title'.");
        const subj = (Object.values(Subject) as string[]).includes(row[3]) ? row[3] : Subject.Python;
        onAddRecommendation({
          id: `rec_bulk_${Date.now()}_${i}`,
          facultyName,
          date: new Date().toLocaleDateString(),
          title: row[0],
          url: row[1] || undefined,
          description: row[2] || '',
          subject: subj,
          goal: row[4] || '',
          expectedLearning: row[5] || '',
          remarks: row[6] || undefined,
          timeToComplete: row[7] || undefined,
        });
        success++;
      } catch (err) {
        failed++;
        errors.push(`Line ${line}: ${(err as Error).message}`);
      }
    });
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
      setProgress(40);
      const rows = parseCSV(text);
      setProgress(60);
      setResult(processRows(rows));
      setProgress(100);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      console.error(err);
      setResult({ success: 0, failed: 1, errors: ['Failed to read or parse file.'] });
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const template = () =>
    downloadText(
      `${HEADERS.join(',')}\nAdvanced Pandas,https://example.com,Deep dive...,Python,Master Dataframes,Handling complex data,"Focus on MultiIndex",2 Hours`,
      'faculty_recommendation_template.csv',
    );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 animate-in fade-in">
      <div className="mb-8 border-b border-gray-200 pb-6">
        <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Faculty Portal</h2>
        <p className="text-gray-500 mt-2 text-sm">Recommend resources and practice material for students.</p>
      </div>

      {toast && (
        <div className="mb-6 p-4 bg-green-50 text-green-800 rounded-lg border border-green-200 flex items-center gap-3 shadow-sm animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 text-green-600" />
          <span className="font-medium">{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ring-1 ring-black/5">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex justify-between items-center">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-bits-blue" />
                New Recommendation
              </h3>
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Entry Form</span>
            </div>
            <div className="p-6 md:p-8">
              <form onSubmit={submit} className="space-y-8">
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-bits-blue border-b border-gray-100 pb-2">1. Context &amp; Subject</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className={labelCls}>Subject</label>
                      <select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls}>
                        {Object.values(Subject).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className={labelCls}>Estimated Time</label>
                      <input
                        type="text"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className={inputCls}
                        placeholder="e.g. 30 Mins, 2 Hours"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-bits-blue border-b border-gray-100 pb-2">2. Resource Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2 space-y-1.5">
                      <label className={labelCls}>
                        Title <Req />
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className={inputCls}
                        placeholder="e.g. Advanced Pandas Techniques"
                        required
                      />
                    </div>
                    <div className="md:col-span-2 space-y-1.5">
                      <label className={labelCls}>URL (Optional)</label>
                      <input
                        type="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        className={inputCls}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="md:col-span-2 space-y-1.5">
                      <label className={labelCls}>
                        Description <Req />
                      </label>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={2}
                        className={inputCls}
                        placeholder="Brief overview of the resource..."
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-bits-blue border-b border-gray-100 pb-2">3. Pedagogy &amp; Goals</h4>
                  <div className="grid grid-cols-1 gap-6">
                    <div className="space-y-1.5">
                      <label className={labelCls}>
                        Goal / Objective <Req />
                      </label>
                      <textarea
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        rows={2}
                        className={inputCls}
                        placeholder="e.g. Master complex data manipulation"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className={labelCls}>
                        Expected Learning Outcomes <Req />
                      </label>
                      <textarea
                        value={learning}
                        onChange={(e) => setLearning(e.target.value)}
                        rows={4}
                        className={inputCls}
                        placeholder="What will the student be able to do after this?"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className={labelCls}>Faculty Remarks (Optional)</label>
                      <textarea
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        rows={2}
                        className={inputCls}
                        placeholder="Any specific tips or context..."
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100">
                  <button
                    type="submit"
                    className="w-full bg-bits-blue text-white font-bold py-3 px-6 rounded-lg hover:bg-blue-800 transition-all shadow-md hover:shadow-lg active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    <Briefcase className="w-5 h-5" />
                    <span>Publish Recommendation</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <UploadPanel
            itemLabel="recommendations"
            uploading={uploading}
            progress={progress}
            result={result}
            inputRef={fileRef}
            onFile={onFile}
            onDismiss={() => setResult(null)}
            onTemplate={template}
          />
        </div>
      </div>
    </div>
  );
};

export default FacultyPortal;
