import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { 
  Pencil, Trash2, Plus, Users, BookOpen, Hammer, ExternalLink, 
  Search, CheckCircle2, Clock, Award, Target, FileText, Mail, ChevronLeft, Handshake 
} from 'lucide-react';

// Sub-components
import QuestionEditor from '../../components/interviewer/QuestionEditor';
import ConfirmationModal from '../../components/interviewer/ConfirmModal';
import AssignExamForm from '../../components/interviewer/AssignExamForm';
import ExamCreator from '../../components/interviewer/ExamCreator';
import ReviewDetailsModal from '../../components/interviewer/ReviewDetailsModal';

export default function InterviewerDashboard() {
  // --- State ---
  const [view, setView] = useState('submissions');
  const [questions, setQuestions] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetId, setTargetId] = useState(null);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState(null);
  
  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    status: 'all',
    award: 'all'
  });

  // --- Data Fetching ---
  const fetchData = async () => {
    try {
      const [qRes, sRes] = await Promise.all([
        api.get('/interviewer/questions'),
        api.get('/interviewer/submissions')
      ]);
      setQuestions(qRes.data);
      setSubmissions(sRes.data);
    } catch (err) {
      console.error("Dashboard Fetch Error:", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [view]);

  // --- Computed Logic (Memoized) ---
  const stats = useMemo(() => {
    const total = submissions.length || 1;
    const reviewed = submissions.filter(s => s.status === 'REVIEWED').length;
    const pending = submissions.filter(s => s.status === 'PENDING').length;
    const elitePending = submissions.filter(s => 
      s.status === 'PENDING' && (s.score / (s.total_questions || 1)) >= 0.8
    ).length;
    
    const avgScore = Math.round(
      submissions.reduce((acc, curr) => acc + ((curr.score / (curr.total_questions || 1)) * 100), 0) / total
    );

    return { reviewedPercent: Math.round((reviewed / total) * 100), pending, elitePending, avgScore };
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter(s => {
      // Basic Search
      const matchesSearch = [s.candidate_name, s.candidate_email, s.exam_title]
        .some(field => field?.toLowerCase().includes(searchTerm.toLowerCase()));

      // Status Filter
      const matchesStatus = filters.status === 'all' || (s.status || '').toLowerCase() === filters.status;

      // Award/Score Filter
      const percentage = (s.total_questions > 0) ? (s.score / s.total_questions) * 100 : 0;
      let award = percentage >= 80 ? 'elite' : percentage >= 60 ? 'qualified' : percentage >= 40 ? 'consider' : 'low';
      const matchesAward = filters.award === 'all' || award === filters.award;

      return matchesSearch && matchesStatus && matchesAward;
    });
  }, [submissions, searchTerm, filters]);

  // --- Handlers ---
  const handleEditClick = (question) => {
    setEditingQuestion({
      ...question,
      test_cases: typeof question.test_cases === 'string' ? JSON.parse(question.test_cases) : question.test_cases
    });
    setView('edit');
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/interviewer/questions/${targetId}`);
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || "Delete failed");
    }
  };

  // --- Sub-Navigation Item ---
  const NavItem = ({ id, icon: Icon, label }) => (
    <button 
      onClick={() => setView(id)} 
      className={`flex items-center gap-3 w-full p-3 rounded-xl transition-all duration-200 ${
        view === id || (view === 'edit' && id === 'questions')
        ? 'bg-blue-600 shadow-lg shadow-blue-900/20 text-white font-bold' 
        : 'hover:bg-slate-800 text-slate-400 font-medium'
      }`}
    >
      <Icon size={20} /> <span>{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen bg-gray-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-6 flex-shrink-0 flex flex-col shadow-2xl z-10">
        <div className="flex items-center gap-3 px-2 mb-10">
          <Handshake className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center font-bold text-xl shadow-inner italic"/>
          <h1 className="text-xl font-bold tracking-tight">Recruiter Hub</h1>
        </div>

        <nav className="space-y-2 flex-1">
          <NavItem id="submissions" icon={Users} label="Submissions" />
          <NavItem id="create-exam" icon={Hammer} label="Exam Builder" />
          <NavItem id="questions" icon={BookOpen} label="Question Bank" />
          <div className="pt-6 mt-6 border-t border-slate-800">
            <NavItem id="assign" icon={Plus} label="Assign Exam" />
          </div>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">
        
        {/* VIEW: SUBMISSIONS */}
        {view === 'submissions' && (
          <div className="p-8 lg:p-12 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-500">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
              <div>
                <h2 className="text-4xl font-black tracking-tight text-slate-900">Candidate Pipeline</h2>
                <p className="text-slate-500 mt-2 font-medium">Real-time oversight of technical assessments and scoring.</p>
              </div>
              
              <div className="relative group w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={20} />
                <input
                  type="text"
                  placeholder="Search candidates, emails, or exams..."
                  className="w-full pl-12 pr-4 py-3.5 bg-white border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </header>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
              <StatCard label="Active Pipeline" val={stats.pending} sub="Awaiting review" icon={Clock} color="orange" />
              <StatCard label="Review Progress" val={`${stats.reviewedPercent}%`} sub="Total completed" icon={CheckCircle2} color="slate" />
              <StatCard label="Elite Performers" val={stats.elitePending} sub="Score > 80%" icon={Award} color="emerald" />
              <StatCard label="Avg. Tech Score" val={`${stats.avgScore}%`} sub="Across all tests" icon={Target} color="indigo" />
            </div>

            {/* Submissions Table Section */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex flex-wrap gap-4 bg-slate-50/50">
                  <FilterDropdown 
                    icon={Award} 
                    value={filters.award} 
                    onChange={(v) => setFilters(f => ({...f, award: v}))}
                    options={[
                      {l: 'All Performance', v: 'all'},
                      {l: 'Elite (80%+)', v: 'elite'},
                      {l: 'Qualified (60%+)', v: 'qualified'},
                      {l: 'Consider (40%+)', v: 'consider'},
                      {l: 'Low (<40%)', v: 'low'},
                    ]} 
                  />
                  <FilterDropdown 
                    icon={Clock} 
                    value={filters.status} 
                    onChange={(v) => setFilters(f => ({...f, status: v}))}
                    options={[
                      {l: 'All Status', v: 'all'},
                      {l: 'Pending Review', v: 'pending'},
                      {l: 'Reviewed', v: 'reviewed'},
                    ]} 
                  />
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-400 text-[11px] font-bold uppercase tracking-widest">
                      <tr>
                        <th className="px-8 py-5">Candidate / Assessment</th>
                        <th className="px-8 py-5">Auto Score</th>
                        <th className="px-8 py-5">Interviewer Rating</th>
                        <th className="px-8 py-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSubmissions.length > 0 ? (
                        filteredSubmissions.map(sub => (
                          <SubmissionRow 
                            key={sub.id} 
                            sub={sub} 
                            onReview={() => setSelectedSubmissionId(sub.id)} 
                          />
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" className="px-8 py-20 text-center text-slate-400 font-medium">
                            No submissions found matching your criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                 </table>
               </div>
            </div>
          </div>
        )}

        {/* VIEW: QUESTION BANK */}
        {view === 'questions' && (
          <div className="p-8 lg:p-12 max-w-7xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
             <div className="flex justify-between items-center mb-10">
               <div>
                 <h2 className="text-4xl font-black text-slate-900">Question Bank</h2>
                 <p className="text-slate-500 mt-2 font-medium">Manage your repository of technical challenges.</p>
               </div>
               <button 
                 onClick={() => {setEditingQuestion(null); setView('edit');}} 
                 className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold flex items-center gap-3 hover:bg-blue-700 shadow-xl shadow-blue-200 transition-all hover:-translate-y-1"
               >
                 <Plus size={22} /> New Question
               </button>
             </div>
             <QuestionTable questions={questions} onEdit={handleEditClick} onDelete={(id) => {setTargetId(id); setIsModalOpen(true);}} />
          </div>
        )}

        {/* VIEW: EDITOR */}
        {view === 'edit' && (
          <div className="p-8 lg:p-12 max-w-5xl mx-auto animate-in fade-in duration-300">
            <button onClick={() => setView('questions')} className="flex items-center gap-2 text-slate-400 hover:text-slate-900 mb-8 transition-colors font-bold uppercase text-xs tracking-widest">
              <ChevronLeft size={18} /> Back to Library
            </button>
            <QuestionEditor 
              initialData={editingQuestion} 
              onSuccess={() => {setEditingQuestion(null); setView('questions'); fetchData();}} 
              onCancel={() => {setEditingQuestion(null); setView('questions');}} 
            />
          </div>
        )}

        {/* VIEW: EXAM CREATOR */}
        {view === 'create-exam' && (
          <div className="p-8 lg:p-12 animate-in fade-in duration-500">
             <ExamCreator questionBank={questions} onSuccess={() => { fetchData(); setView('submissions'); }} />
          </div>
        )}
        
        {/* VIEW: ASSIGN */}
        {view === 'assign' && (
          <div className="p-8 lg:p-12 flex justify-center items-start min-h-full">
            <div className="w-full max-w-2xl bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-2xl animate-in zoom-in-95 duration-300">
               <h2 className="text-3xl font-black mb-2">Assign Assessment</h2>
               <p className="text-slate-500 mb-8 font-medium">Generate a secure test link for your candidate.</p>
               <AssignExamForm questions={questions} onSuccess={() => setView('submissions')} />
            </div>
          </div>
        )}
      </main>

      {/* --- Global Modals --- */}
      {selectedSubmissionId && (
        <ReviewDetailsModal
          submissionId={selectedSubmissionId}
          onClose={() => setSelectedSubmissionId(null)}
          onUpdate={() => { fetchData(); setSelectedSubmissionId(null); }}
        />
      )}

      <ConfirmationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={confirmDelete}
        title="Delete Question?"
        message="This will permanently remove the question from the bank. Linked exams will retain their existing data."
      />
    </div>
  );
}

// --- Internal Helper Components ---

function StatCard({ label, val, sub, icon: Icon, color }) {
  const colors = {
    orange: 'border-l-orange-400 text-orange-600',
    emerald: 'border-l-emerald-500 text-emerald-600',
    indigo: 'border-l-indigo-500 text-indigo-600',
    slate: 'border-l-slate-400 text-slate-600'
  };
  return (
    <div className={`bg-white p-7 rounded-[2rem] border shadow-sm border-l-[6px] ${colors[color]}`}>
      <div className="flex justify-between items-start mb-3">
        <span className="text-[10px] font-black uppercase tracking-[0.15em] opacity-70">{label}</span>
        <div className="p-2 bg-slate-50 rounded-lg"><Icon size={18} className="opacity-80" /></div>
      </div>
      <div className="text-4xl font-black text-slate-900 tracking-tight">{val}</div>
      <div className="text-[12px] text-slate-400 mt-2 font-semibold italic">{sub}</div>
    </div>
  );
}

function FilterDropdown({ icon: Icon, value, onChange, options }) {
  return (
    <div className="relative group">
      <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors" size={16} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-11 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-bold text-slate-700 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 appearance-none cursor-pointer hover:bg-white hover:border-slate-300 transition-all shadow-sm"
      >
        {options.map(opt => <option key={opt.v} value={opt.v}>{opt.l}</option>)}
      </select>
    </div>
  );
}

function SubmissionRow({ sub, onReview }) {
  const percentage = Math.round((sub.score / (sub.total_questions || 1)) * 100);
  
  const getBadge = (p) => {
    if (p >= 80) return { l: 'Elite', c: 'bg-emerald-50 text-emerald-700 border-emerald-100', i: <Award size={12}/> };
    if (p >= 60) return { l: 'Qualified', c: 'bg-blue-50 text-blue-700 border-blue-100', i: <CheckCircle2 size={12}/> };
    if (p >= 40) return { l: 'Consider', c: 'bg-amber-50 text-amber-700 border-amber-100', i: <Target size={12}/> };
    return { l: 'Low', c: 'bg-slate-50 text-slate-500 border-slate-100', i: <Clock size={12}/> };
  };

  const badge = getBadge(percentage);

  return (
    <tr className="hover:bg-slate-50/80 transition-all group">
      <td className="px-8 py-6">
        <div className="flex items-center gap-3">
          <div className="font-bold text-slate-900 text-base">{sub.candidate_name}</div>
          {sub.status === 'PENDING' && <span className="h-2 w-2 rounded-full bg-orange-400 animate-pulse" title="Awaiting Review" />}
        </div>
        <div className="flex flex-col gap-1 mt-1.5">
          <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5"><Mail size={13} className="opacity-70" /> {sub.candidate_email}</span>
          <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5"><FileText size={13} className="opacity-70" /> {sub.exam_title}</span>
        </div>
      </td>
      <td className="px-8 py-6">
        <div className="flex items-center gap-4 mb-2.5">
          <span className="text-2xl font-black text-slate-800 tracking-tighter">{percentage}%</span>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-tight ${badge.c}`}>
            {badge.i} {badge.l}
          </div>
        </div>
        <div className="w-40 bg-slate-100 h-2 rounded-full overflow-hidden shadow-inner">
          <div className="bg-slate-900 h-full transition-all duration-1000 ease-out" style={{ width: `${percentage}%` }} />
        </div>
      </td>
      <td className="px-8 py-6">
        {sub.status === 'REVIEWED' ? (
          <div className="flex items-center gap-3">
            <span className="text-sm font-black text-blue-600">{Math.round((sub.manual_score / sub.total_questions) * 100)}%</span>
            <div className="w-16 h-1.5 bg-blue-50 rounded-full overflow-hidden">
               <div className="bg-blue-500 h-full" style={{ width: `${(sub.manual_score / sub.total_questions) * 100}%` }} />
            </div>
          </div>
        ) : (
          <span className="text-[10px] font-black bg-white text-slate-400 px-3 py-1.5 rounded-full border border-slate-200 uppercase tracking-widest shadow-sm">Pending Review</span>
        )}
      </td>
      <td className="px-8 py-6 text-right">
        <button 
          onClick={onReview} 
          className="inline-flex items-center gap-2.5 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-xs font-black hover:bg-blue-600 transition-all shadow-lg shadow-slate-200 active:scale-95"
        >
          Review <ExternalLink size={14} />
        </button>
      </td>
    </tr>
  );
}

function QuestionTable({ questions, onEdit, onDelete }) {
  return (
    <div className="bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden">
      <table className="w-full text-left">
        <thead className="bg-slate-50/50 border-b border-slate-100 text-[11px] font-black text-slate-400 uppercase tracking-widest">
          <tr>
            <th className="px-8 py-5">Technical Challenge</th>
            <th className="px-8 py-5 text-center">Difficulty</th>
            <th className="px-8 py-5">Category</th>
            <th className="px-8 py-5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {questions.map(q => (
            <tr key={q.id} className="hover:bg-slate-50/50 transition-colors group">
              <td className="px-8 py-6">
                <div className="font-bold text-slate-800 text-base">{q.title}</div>
                <div className="text-xs text-slate-400 mt-1 line-clamp-1">{q.description || 'No description provided'}</div>
              </td>
              <td className="px-8 py-6 text-center">
                <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm border ${
                  q.difficulty === 'hard' ? 'bg-red-50 text-red-600 border-red-100' : 
                  q.difficulty === 'medium' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                }`}>
                  {q.difficulty}
                </span>
              </td>
              <td className="px-8 py-6 text-slate-500 text-[11px] font-black uppercase tracking-wider">{q.type || 'Coding'}</td>
              <td className="px-8 py-6 text-right">
                <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => onEdit(q)} className="p-2.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all shadow-sm border border-transparent hover:border-blue-100"><Pencil size={18} /></button>
                  <button onClick={() => onDelete(q.id)} className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all shadow-sm border border-transparent hover:border-red-100"><Trash2 size={18} /></button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}