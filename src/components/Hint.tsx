import type { ReactNode } from 'react';

const STYLES = {
  blue: 'bg-blue-50 text-blue-700 border-blue-100',
  yellow: 'bg-yellow-50 text-yellow-800 border-yellow-100',
  pink: 'bg-pink-50 text-pink-700 border-pink-100',
};

const Hint = ({ children, color = 'blue' }: { children: ReactNode; color?: keyof typeof STYLES }) => (
  <div
    className={`mt-1.5 p-2 rounded-lg border text-[11px] font-medium flex gap-2 animate-in fade-in slide-in-from-top-1 ${STYLES[color]}`}
  >
    <span className="shrink-0">💡</span>
    <div>{children}</div>
  </div>
);

export default Hint;
