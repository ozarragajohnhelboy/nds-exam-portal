import React from 'react';
import { X, Code2, CheckCircle2, Info } from 'lucide-react';

export default function QuestionPreview({ data, onClose }) {
    if (!data) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-nds-navy/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-xl shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-4">
                
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <div className="flex items-center gap-3">
                        <div className="bg-nds-navy text-white p-2 rounded-lg">
                            <Info size={20} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-nds-navy leading-none">{data.title || 'Untitled Question'}</h2>
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">
                                Candidate View Simulation
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
                        <X size={20} />
                    </button>
                </div>

                {/* Modal Content */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    
                    {/* Difficulty Badge */}
                    <div className="mb-6">
                        <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${
                            data.difficulty === 'hard' ? 'bg-red-50 text-red-600 border-red-100' : 
                            data.difficulty === 'medium' ? 'bg-amber-50 text-amber-600 border-amber-100' : 
                            'bg-green-50 text-green-600 border-green-100'
                        }`}>
                            {data.difficulty}
                        </span>
                    </div>

                    {/* The Rich Text Content - Crucial Prose Class */}
                    <div 
                        className="prose prose-slate max-w-none mb-10"
                        dangerouslySetInnerHTML={{ __html: data.content || '<p className="text-slate-400 italic">No instructions provided.</p>' }}
                    />

                    {/* Specific Type Previews */}
                    {data.type === 'CODING' && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-nds-steel mb-2">
                                <Code2 size={16} />
                                <h3 className="text-xs font-black uppercase tracking-widest">Initial Environment ({data.language})</h3>
                            </div>
                            <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-sm overflow-x-auto border border-slate-800 shadow-inner">
                                <code>{data.starter_code || '// No starter code provided'}</code>
                            </pre>
                        </div>
                    )}

                    {data.type === 'MULTIPLE_CHOICE' && (
                        <div className="space-y-3">
                            <h3 className="text-xs font-black uppercase tracking-widest text-nds-steel mb-4">Select the correct answer:</h3>
                            {data.options?.map((opt, i) => (
                                <div key={i} className="flex items-center gap-4 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer group">
                                    <div className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-nds-steel flex-shrink-0" />
                                    <span className="text-slate-700 font-medium">{opt.text || `Option ${i + 1}`}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {data.type === 'IDENTIFICATION' && (
                        <div className="space-y-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-nds-steel">Your Answer:</h3>
                            <div className="w-full h-12 border-2 border-dashed border-slate-200 rounded-lg flex items-center px-4 text-slate-400 italic">
                                Candidate types their response here...
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
                    <button 
                        onClick={onClose}
                        className="btn-primary"
                    >
                        Close Preview
                    </button>
                </div>
            </div>
        </div>
    );
}