import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Question } from '../types';

const Analytics = ({ questions }: { questions: Question[] }) => {
  const counts: Record<string, number> = {};
  questions.forEach((q) => (counts[q.topic] = (counts[q.topic] || 0) + 1));
  const data = Object.keys(counts).map((name) => ({ name, count: counts[name] }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 animate-in fade-in">
      <h2 className="text-3xl font-bold text-gray-900 mb-8">Preparation Analytics</h2>
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
        <h3 className="text-lg font-bold text-gray-800 mb-6">Question Distribution by Topic</h3>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <XAxis dataKey="name" stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: '#F3F4F6' }}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="count" fill="#003366" radius={[4, 4, 0, 0]} barSize={50}>
                {data.map((_, i) => (
                  <Cell key={`cell-${i}`} fill={i % 2 === 0 ? '#003366' : '#8B0000'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
