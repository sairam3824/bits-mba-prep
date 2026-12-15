import type { ChangeEvent, ReactNode, RefObject } from 'react';
import { Briefcase, Upload, X } from 'lucide-react';
import type { UploadResult } from '../types';

interface Props {
  itemLabel: string;
  uploading: boolean;
  progress: number;
  result: UploadResult | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onDismiss: () => void;
  onTemplate: () => void;
  extra?: ReactNode;
}

/** Shared "Bulk Upload" sidebar card used by the Admin and Faculty portals. */
const UploadPanel = ({ itemLabel, uploading, progress, result, inputRef, onFile, onDismiss, onTemplate, extra }: Props) => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 ring-1 ring-black/5">
    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2 text-lg">
      <Upload className="w-5 h-5 text-bits-blue" />
      Bulk Upload
    </h3>
    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
      Upload a CSV file to add multiple {itemLabel} at once.
      <br />
      <span className="text-xs text-gray-400">Ensure formatting matches the template.</span>
    </p>
    <div className="space-y-4">
      <label
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer group bg-gray-50/50 block w-full ${
          uploading ? 'border-gray-300 bg-gray-100 cursor-wait' : 'border-gray-200 hover:border-bits-blue hover:bg-blue-50/30'
        }`}
      >
        <div className="bg-white w-12 h-12 rounded-full shadow-sm flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
          <Upload className="w-6 h-6 text-bits-blue" />
        </div>
        <p className="text-sm font-semibold text-gray-900 group-hover:text-bits-blue">
          {uploading ? 'Uploading...' : 'Click to upload CSV'}
        </p>
        <p className="text-[10px] text-gray-400 mt-1">Max file size: 5MB</p>
        <input type="file" className="hidden" accept=".csv" ref={inputRef} onChange={onFile} disabled={uploading} />
      </label>

      {extra}

      {uploading && (
        <div className="mt-2">
          <div className="flex justify-between text-xs mb-1 font-medium text-gray-600">
            <span>Processing...</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div className="bg-bits-blue h-2 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {result && (
        <div className="mt-4 animate-in fade-in">
          <div className="flex gap-4 mb-4">
            <div className="flex-1 bg-green-50 border border-green-100 p-3 rounded-lg flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-green-600">{result.success}</span>
              <span className="text-xs font-medium text-green-800 uppercase">Success</span>
            </div>
            <div className="flex-1 bg-red-50 border border-red-100 p-3 rounded-lg flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-red-600">{result.failed}</span>
              <span className="text-xs font-medium text-red-800 uppercase">Failed</span>
            </div>
          </div>
          {result.errors.length > 0 && (
            <div className="bg-red-50 border border-red-100 rounded-lg p-3 max-h-48 overflow-y-auto">
              <h4 className="text-xs font-bold text-red-800 uppercase mb-2 flex items-center gap-1">
                <X className="w-4 h-4" /> Error Log
              </h4>
              <ul className="space-y-1">
                {result.errors.map((err, i) => (
                  <li
                    key={i}
                    className="text-xs text-red-700 font-mono border-b border-red-100 last:border-0 pb-1 last:pb-0 leading-normal"
                  >
                    • {err}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button onClick={onDismiss} className="w-full mt-3 text-xs text-gray-500 hover:text-gray-800 underline text-center">
            Dismiss Report
          </button>
        </div>
      )}

      <button
        onClick={onTemplate}
        disabled={uploading}
        className="w-full py-2.5 text-xs font-bold uppercase tracking-wide text-bits-blue bg-white hover:bg-blue-50 rounded-lg transition-colors border border-blue-100 flex items-center justify-center gap-2 shadow-sm"
      >
        <Briefcase className="w-4 h-4" />
        Download CSV Template
      </button>
    </div>
  </div>
);

export default UploadPanel;
