import { BookOpen, Briefcase } from 'lucide-react';
import Typewriter from './Typewriter';
import type { View } from '../types';

interface Props {
  questionCount: number;
  resourceCount: number;
  onNavigate: (v: View) => void;
}

const Home = ({ questionCount, resourceCount, onNavigate }: Props) => (
  <div className="animate-in fade-in duration-500">
    <div className="bg-gradient-to-br from-bits-blue via-bits-dark to-bits-maroon text-white py-24 px-4 text-center relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
      <div className="relative z-10 max-w-4xl mx-auto">
        <h1 className="text-5xl md:text-6xl font-bold mb-6 tracking-tight">
          {' '}
          Unlock your Analytics{' '}
          <span className="text-bits-gold">
            <Typewriter text="Career" />
          </span>
        </h1>
        <p className="text-xl text-blue-100 mb-10 font-light">
          Student Led preparation portal for BITS Pilani MBA Analytics. Access {questionCount}+ interview questions,{' '}
          {resourceCount}+ curated resources, and comprehensive placement preparation.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <button
            onClick={() => onNavigate('questions')}
            className="bg-bits-gold text-white font-bold py-3 px-8 rounded-lg hover:bg-yellow-500 transition-transform transform hover:scale-105 shadow-lg"
          >
            Start Practice
          </button>
          <button
            onClick={() => onNavigate('recommendations')}
            className="bg-white/10 backdrop-blur-sm border border-white/30 text-white font-bold py-3 px-8 rounded-lg hover:bg-white/20 transition-colors"
          >
            Faculty Recs
          </button>
        </div>
      </div>
    </div>

    <div className="max-w-7xl mx-auto px-4 py-16 -mt-10 relative z-20">
      <div className="grid md:grid-cols-3 gap-8">
        <div
          onClick={() => onNavigate('questions')}
          className="bg-white p-8 rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="w-14 h-14 bg-blue-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-bits-blue transition-colors">
            <BookOpen className="w-7 h-7 text-bits-blue group-hover:text-white" />
          </div>
          <h3 className="text-xl font-bold mb-2 text-gray-900">Question Bank</h3>
          <p className="text-gray-600">
            Filter by company, difficulty, and topic. Access specific questions asked in previous BITS placement seasons.
          </p>
        </div>
        <div
          onClick={() => onNavigate('resources')}
          className="bg-white p-8 rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all cursor-pointer group"
        >
          <div className="w-14 h-14 bg-green-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-green-600 transition-colors">
            <Briefcase className="w-7 h-7 text-green-600 group-hover:text-white" />
          </div>
          <h3 className="text-xl font-bold mb-2 text-gray-900">Curated Resources</h3>
          <p className="text-gray-600">
            Top-rated tutorials for Python, SQL, and Product Management from Coursera, Kaggle, and more.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export default Home;
