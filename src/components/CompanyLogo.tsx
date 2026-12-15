import { useState } from 'react';

const COLORS = [
  'bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500',
  'bg-emerald-500', 'bg-teal-500', 'bg-cyan-500', 'bg-sky-500', 'bg-blue-500', 'bg-indigo-500',
  'bg-violet-500', 'bg-purple-500', 'bg-fuchsia-500', 'bg-pink-500', 'bg-rose-500',
];

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length === 1 ? parts[0].substring(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
};

const colorFor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
};

const CompanyLogo = ({ url, name, className = '' }: { url?: string; name: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <div className={`${className} ${colorFor(name)} flex items-center justify-center text-white font-bold shadow-sm`}>
        <span className="text-lg tracking-wider">{initials(name)}</span>
      </div>
    );
  }
  return <img src={url} alt={name} className={`${className} object-contain bg-white`} onError={() => setFailed(true)} />;
};

export default CompanyLogo;
