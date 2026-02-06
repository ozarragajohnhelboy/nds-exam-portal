import React from 'react';

const colors = {
  orange: 'border-l-orange-400 text-orange-600',
  emerald: 'border-l-emerald-500 text-emerald-600',
  indigo: 'border-l-indigo-500 text-indigo-600',
  slate: 'border-l-slate-400 text-slate-600'
};

export const StatCard = ({ label, val, sub, icon: Icon, color = 'slate' }) => (
  <div className={`bg-white p-6 rounded-2xl border shadow-sm border-l-4 ${colors[color]}`}>
    <div className="flex justify-between items-start mb-2">
      <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">{label}</span>
      <Icon size={18} className="opacity-60" />
    </div>
    <div className="text-3xl font-black text-slate-900">{val}</div>
    <div className="text-[11px] text-slate-400 mt-1 font-medium">{sub}</div>
  </div>
);