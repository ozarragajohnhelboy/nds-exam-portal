import React from 'react';
import { Mail, FileText, Award, CheckCircle2, Target, Clock, ExternalLink } from 'lucide-react';

export const SubmissionRow = ({ sub, onReview }) => {
  const percentage = Math.round((sub.score / (sub.total_questions || 1)) * 100);
  
  const getBadge = (p) => {
    if (p >= 80) return { l: 'Elite', c: 'bg-emerald-50 text-emerald-700 border-emerald-100', i: <Award size={12}/> };
    if (p >= 60) return { l: 'Qualified', c: 'bg-blue-50 text-blue-700 border-blue-100', i: <CheckCircle2 size={12}/> };
    if (p >= 40) return { l: 'Consider', c: 'bg-amber-50 text-amber-700 border-amber-100', i: <Target size={12}/> };
    return { l: 'Low', c: 'bg-slate-50 text-slate-500 border-slate-100', i: <Clock size={12}/> };
  };

  const badge = getBadge(percentage);

  return (
    <tr className="hover:bg-slate-50/50 transition-colors group">
      <td className="px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="font-bold text-slate-900">{sub.candidate_name}</div>
          {sub.is_active && <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
        </div>
        <div className="flex flex-col gap-0.5 mt-1 text-xs text-slate-400">
          <span className="flex items-center gap-1"><Mail size={12} /> {sub.candidate_email}</span>
          <span className="flex items-center gap-1"><FileText size={12} /> {sub.exam_title}</span>
        </div>
      </td>
      <td className="px-6 py-5">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-lg font-black text-slate-800">{percentage}%</span>
          <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-tighter ${badge.c}`}>
            {badge.i} {badge.l}
          </div>
        </div>
        <div className="w-32 bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div className="bg-slate-400 h-full transition-all duration-700" style={{ width: `${percentage}%` }} />
        </div>
      </td>
      <td className="px-6 py-5 text-right">
        <button onClick={onReview} className="inline-flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-blue-600 transition-all shadow-sm">
          Review <ExternalLink size={14} />
        </button>
      </td>
    </tr>
  );
};