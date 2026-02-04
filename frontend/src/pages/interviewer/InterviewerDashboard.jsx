import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Pencil, Trash2, Plus, Users, BookOpen, Hammer, ExternalLink, Search, CheckCircle, CheckCircle2, Clock, Award, Target, FileText, Mail } from 'lucide-react';
import QuestionEditor from '../../components/interviewer/QuestionEditor';
import ConfirmationModal from '../../components/interviewer/ConfirmModal';
import AssignExamForm from '../../components/interviewer/AssignExamForm';
import ExamCreator from '../../components/interviewer/ExamCreator';
import ReviewDetailsModal from '../../components/interviewer/ReviewDetailsModal';

export default function InterviewerDashboard() {
    const [view, setView] = useState('submissions'); // Default to submissions for oversight
    const [questions, setQuestions] = useState([]);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [targetId, setTargetId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSubmissionId, setSelectedSubmissionId] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [filterAward, setFilterAward] = useState('all');
    const [filterActive, setFilterActive] = useState(true);


    useEffect(() => {
        fetchData();
    }, [view]);

    const fetchData = async () => {
        try {
            // Fetch both if needed, but primarily based on view
            const qRes = await api.get('/interviewer/questions');
            setQuestions(qRes.data);

            const sRes = await api.get('/interviewer/submissions');
            setSubmissions(sRes.data);
        } catch (err) {
            console.error("Fetch error:", err);
        }
    };

    const handleCreateClick = () => {
        setEditingQuestion(null);
        setView('edit');
    };

    const handleEditClick = (question) => {
        const formattedQuestion = {
            ...question,
            test_cases: typeof question.test_cases === 'string'
                ? JSON.parse(question.test_cases)
                : question.test_cases
        };
        setEditingQuestion(formattedQuestion);
        setView('edit');
    };

    const handleSuccess = () => {
        setEditingQuestion(null);
        setView('questions');
        fetchData();
    };

    const handleCancel = () => {
        setEditingQuestion(null);
        setView('questions');
    };

    const openDeleteModal = (id) => {
        setTargetId(id);
        setIsModalOpen(true);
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

    // Submissions filter logic
    const filteredSubmissions = submissions.filter(s => {
        // 1. MUST be an active assignment
        if (s.is_active === false) return false;

        // 2. Search Filter
        const matchesSearch =
            s.candidate_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.candidate_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.exam_title?.toLowerCase().includes(searchTerm.toLowerCase());

        // 3. Status Filter (Pending vs Reviewed)
        const matchesStatus = filterStatus === 'all'
            ? true
            : (s.status || '').toLowerCase() === filterStatus;

        // 4. Award Filter
        const percentage = (s.total_questions > 0) ? (s.score / s.total_questions) * 100 : 0;
        let award = 'low';
        if (percentage >= 80) award = 'elite';
        else if (percentage >= 60) award = 'qualified';
        else if (percentage >= 40) award = 'consider';

        const matchesAward = filterAward === 'all'
            ? true
            : award === filterAward;

        return matchesSearch && matchesStatus && matchesAward;
    });

    const getScoreBadge = (score, total) => {
        const percentage = total > 0 ? (score / total) * 100 : 0;

        if (percentage >= 80) return {
            label: 'Elite',
            icon: <Award size={12} />,
            classes: 'bg-emerald-50 text-emerald-700 border-emerald-200'
        };
        if (percentage >= 60) return {
            label: 'Qualified',
            icon: <CheckCircle size={12} />,
            classes: 'bg-blue-50 text-blue-700 border-blue-200'
        };
        if (percentage >= 40) return {
            label: 'Consider',
            icon: <Target size={12} />,
            classes: 'bg-amber-50 text-amber-700 border-amber-200'
        };
        return {
            label: 'Low',
            icon: <Clock size={12} />,
            classes: 'bg-slate-50 text-slate-500 border-slate-200'
        };
    };

    return (
        <div className="flex h-screen bg-gray-50">
            {/* Sidebar Navigation */}
            <nav className="w-64 bg-slate-900 text-white p-6 space-y-8 flex-shrink-0">
                <div className="flex items-center gap-2 px-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold">R</div>
                    <h1 className="text-xl font-bold tracking-tight">RecruitAI</h1>
                </div>

                <div className="space-y-2">
                    <button onClick={() => setView('submissions')} className={`flex items-center gap-3 w-full p-3 rounded-lg transition-colors ${view === 'submissions' ? 'bg-blue-600 shadow-lg shadow-blue-900/20' : 'hover:bg-slate-800 text-slate-400'}`}>
                        <Users size={20} /> Submissions
                    </button>
                    <button onClick={() => setView('create-exam')} className={`flex items-center gap-3 w-full p-3 rounded-lg transition-colors ${view === 'create-exam' ? 'bg-blue-600 shadow-lg shadow-blue-900/20' : 'hover:bg-slate-800 text-slate-400'}`}>
                        <Hammer size={20} /> Exam Builder
                    </button>
                    <button onClick={() => setView('questions')} className={`flex items-center gap-3 w-full p-3 rounded-lg transition-colors ${view === 'questions' ? 'bg-blue-600 shadow-lg shadow-blue-900/20' : 'hover:bg-slate-800 text-slate-400'}`}>
                        <BookOpen size={20} /> Question Bank
                    </button>
                    <div className="pt-4 mt-4 border-t border-slate-800">
                        <button onClick={() => setView('assign')} className={`flex items-center gap-3 w-full p-3 rounded-lg transition-colors ${view === 'assign' ? 'bg-blue-600' : 'hover:bg-slate-800 text-slate-400'}`}>
                            <Plus size={20} /> Assign Exam
                        </button>
                    </div>
                </div>
            </nav>

            <main className="flex-1 overflow-y-auto p-8">
                {/* --- VIEW: SUBMISSIONS --- */}
                {view === 'submissions' && (
                    <section className="animate-in fade-in duration-500">
                        <header className="flex justify-between items-end mb-8">
                            <div>
                                <h2 className="text-3xl font-bold text-slate-900">Candidate Submissions</h2>
                                <p className="text-slate-500">Track and review technical assessments in real-time.</p>
                            </div>
                            {/* Search Input */}
                            <div className="relative">
                                <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="Search candidates..."
                                    className="pl-10 pr-4 py-2 border rounded-xl w-64 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </header>

                        {/* Stats Overview */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                            {/* Active Pipeline Card */}
                            <div className="bg-white p-5 rounded-xl border shadow-sm border-l-4 border-l-orange-400">
                                <div className="flex justify-between items-start">
                                    <div className="text-orange-600 text-xs font-bold uppercase tracking-wider">Active Pipeline</div>
                                    <Clock size={18} className="text-orange-400" />
                                </div>
                                <div className="text-3xl font-bold mt-2 text-slate-900">
                                    {submissions.filter(s => s.status === 'PENDING').length}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-1 font-medium">Candidates awaiting review</div>
                            </div>

                            {/* Completion Rate */}
                            <div className="bg-white p-5 rounded-xl border shadow-sm">
                                <div className="flex justify-between items-start">
                                    <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">Review Progress</div>
                                    <CheckCircle2 size={18} className="text-slate-400" />
                                </div>
                                <div className="text-3xl font-bold mt-2 text-slate-900">
                                    {Math.round((submissions.filter(s => s.status === 'REVIEWED').length / (submissions.length || 1)) * 100)}%
                                </div>
                                <div className="text-[10px] text-slate-400 mt-1 font-medium">Total submissions reviewed</div>
                            </div>

                            {/* Elite (Active Only) */}
                            <div className="bg-white p-5 rounded-xl border shadow-sm border-l-4 border-l-emerald-500">
                                <div className="flex justify-between items-start">
                                    <div className="text-emerald-600 text-xs font-bold uppercase tracking-wider">Elite (Pending)</div>
                                    <Award size={18} className="text-emerald-500" />
                                </div>
                                <div className="text-3xl font-bold mt-2 text-emerald-700">
                                    {submissions.filter(s => s.status === 'PENDING' && (s.score / (s.total_questions || 1)) >= 0.8).length}
                                </div>
                                <div className="text-[10px] text-emerald-600/70 mt-1 font-medium">Unreviewed top performers</div>
                            </div>

                            {/* Average Score */}
                            <div className="bg-white p-5 rounded-xl border shadow-sm border-l-4 border-l-indigo-500">
                                <div className="flex justify-between items-start">
                                    <div className="text-indigo-600 text-xs font-bold uppercase tracking-wider">Avg. Tech Score</div>
                                    <Target size={18} className="text-indigo-500" />
                                </div>
                                <div className="text-3xl font-bold mt-2 text-indigo-700">
                                    {submissions.length > 0
                                        ? Math.round(submissions.reduce((acc, curr) => acc + ((curr.score / (curr.total_questions || 1)) * 100), 0) / submissions.length)
                                        : 0}%
                                </div>
                                <div className="text-[10px] text-indigo-600/70 mt-1 font-medium">Across all candidates</div>
                            </div>
                        </div>
                        {/* Filter Bar */}
                        <div className="flex flex-wrap items-center gap-4 mb-8">
                            {/* Performance/Award Filter */}
                            <div className="relative group">
                                <Award className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={18} />
                                <select
                                    value={filterAward}
                                    onChange={(e) => setFilterAward(e.target.value)}
                                    className="pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm appearance-none focus:ring-2 focus:ring-indigo-500 outline-none font-semibold text-slate-700 shadow-sm hover:border-slate-300 transition-all cursor-pointer min-w-[180px]"
                                >
                                    <option value="all">All Performance</option>
                                    <option value="elite">Elite (80%+)</option>
                                    <option value="qualified">Qualified (60%+)</option>
                                    <option value="consider">Consider (40%+)</option>
                                    <option value="low">Low (&lt;40%)</option>
                                </select>
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                </div>
                            </div>

                            {/* Review Status Filter */}
                            <div className="relative group">
                                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={18} />
                                <select
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                    className="pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm appearance-none focus:ring-2 focus:ring-indigo-500 outline-none font-semibold text-slate-700 shadow-sm hover:border-slate-300 transition-all cursor-pointer min-w-[180px]"
                                >
                                    <option value="all">All Submissions</option>
                                    <option value="pending">Pending Review</option>
                                    <option value="reviewed">Reviewed</option>
                                </select>
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                </div>
                            </div>

                            {/* Spacer to push potential future buttons to the right */}
                            <div className="flex-1"></div>
                        </div>
                        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="p-4 text-xs font-bold text-slate-500 uppercase">Candidate</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Automated Score
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Manual Rating
                                        </th>
                                        <th className="p-4 text-xs font-bold text-slate-500 uppercase text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredSubmissions.map(sub => (
                                        <tr key={sub.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    {/* Pulsing Active Indicator */}
                                                    {sub.is_active && (
                                                        <span className="relative flex h-2 w-2">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                                        </span>
                                                    )}
                                                    <div className="font-semibold text-gray-900">{sub.candidate_name}</div>
                                                </div>
                                                <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                    <Mail size={12} className="opacity-70" /> {sub.candidate_email}
                                                </div>
                                                <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                    <FileText size={12} className="opacity-70" /> {sub.exam_title}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex flex-col gap-1.5">
                                                    {/* Row 1: Score and Badge with Spacing */}
                                                    <div className="flex items-center gap-4"> {/* Increased gap from 2 to 4 */}
                                                        {(() => {
                                                            const total = sub.total_questions || 1;
                                                            const percentage = Math.round((sub.score / total) * 100);
                                                            const badge = getScoreBadge(sub.score, sub.total_questions);

                                                            return (
                                                                <>
                                                                    <span className="text-base font-bold text-slate-900 leading-none min-w-[45px]">
                                                                        {percentage}%
                                                                    </span>

                                                                    {/* The Badge with internal icon spacing */}
                                                                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-bold text-[10px] uppercase tracking-wider ${badge.classes}`}>
                                                                        {badge.icon}
                                                                        <span>{badge.label}</span>
                                                                    </div>
                                                                </>
                                                            );
                                                        })()}
                                                    </div>

                                                    {/* Row 2: Progress Bar and Fraction */}
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-24 bg-slate-100 rounded-full h-1 overflow-hidden">
                                                            <div
                                                                className="h-full bg-slate-400 rounded-full transition-all duration-500"
                                                                style={{ width: `${Math.min(100, (sub.score / (sub.total_questions || 1)) * 100)}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-[10px] text-slate-400 font-mono font-medium">
                                                            {sub.score}/{sub.total_questions}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {sub.manual_score ? (
                                                    <div className="flex items-center">
                                                        <span className="text-sm font-semibold text-indigo-600">{Math.min(100, (sub.manual_score / (sub.total_questions || 1)) * 100)}%</span>
                                                        <div className="ml-2 w-16 bg-indigo-100 rounded-full h-1.5">
                                                            <div
                                                                className="bg-indigo-500 h-1.5 rounded-full"
                                                                style={{ width: `${Math.min(100, (sub.manual_score / (sub.total_questions || 1)) * 100)}%` }}
                                                            ></div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                                                        Pending Review
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right">
                                                <button onClick={() => setSelectedSubmissionId(sub.id)} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-800 transition-all flex items-center gap-2 ml-auto">
                                                    Review <ExternalLink size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* --- VIEW: QUESTION BANK --- */}
                {view === 'questions' && (
                    <section className="animate-in slide-in-from-bottom-4 duration-500">
                        <div className="flex justify-between items-center mb-8">
                            <div>
                                <h2 className="text-3xl font-bold text-slate-900">Question Bank</h2>
                                <p className="text-slate-500">Manage your repository of technical challenges.</p>
                            </div>
                            <button onClick={handleCreateClick} className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95">
                                <Plus size={20} /> New Question
                            </button>
                        </div>
                        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b">
                                    <tr>
                                        <th className="p-4 font-bold text-slate-500 text-xs uppercase">Challenge Title</th>
                                        <th className="p-4 font-bold text-slate-500 text-xs uppercase">Difficulty</th>
                                        <th className="p-4 font-bold text-slate-500 text-xs uppercase">Type</th>
                                        <th className="p-4 font-bold text-slate-500 text-xs uppercase text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {questions.map(q => (
                                        <tr key={q.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="p-4 font-bold text-slate-700">{q.title}</td>
                                            <td className="p-4">
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${q.difficulty === 'hard' ? 'bg-red-100 text-red-700' : q.difficulty === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                                                    {q.difficulty}
                                                </span>
                                            </td>
                                            <td className="p-4 text-slate-500 text-sm font-medium uppercase">{q.type}</td>
                                            <td className="p-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button onClick={() => handleEditClick(q)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><Pencil size={18} /></button>
                                                    <button onClick={() => openDeleteModal(q.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={18} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* --- VIEW: EDITOR --- */}
                {view === 'edit' && (
                    <div className="max-w-5xl mx-auto animate-in fade-in duration-300">
                        <div className="flex items-center gap-4 mb-8">
                            <button onClick={handleCancel} className="p-2 hover:bg-white rounded-full border transition-all">←</button>
                            <h2 className="text-3xl font-bold">{editingQuestion ? 'Edit Question' : 'Create Question'}</h2>
                        </div>
                        <QuestionEditor initialData={editingQuestion} onSuccess={handleSuccess} onCancel={handleCancel} />
                    </div>
                )}

                {/* --- VIEW: EXAM BUILDER --- */}
                {view === 'create-exam' && (
                    <section className="animate-in slide-in-from-right-4 duration-500">
                        <div className="mb-8">
                            <h2 className="text-3xl font-bold text-slate-900">Exam Builder</h2>
                            <p className="text-slate-500">Combine questions into reusable assessment templates.</p>
                        </div>
                        <ExamCreator questionBank={questions} onSuccess={() => { fetchData(); }} />
                    </section>
                )}

                {/* --- VIEW: ASSIGN --- */}
                {view === 'assign' && (
                    <section className="max-w-2xl mx-auto animate-in zoom-in-95 duration-300">
                        <div className="bg-white p-8 rounded-3xl border shadow-xl">
                            <h2 className="text-2xl font-bold mb-2">Assign New Assessment</h2>
                            <p className="text-slate-500 mb-8">Send an invite to a candidate for a specific exam template.</p>
                            <AssignExamForm questions={questions} onSuccess={() => setView('submissions')} />
                        </div>
                    </section>
                )}

                {selectedSubmissionId && (
                    <ReviewDetailsModal
                        submissionId={selectedSubmissionId}
                        onClose={() => setSelectedSubmissionId(null)}
                        onUpdate={() => {
                            fetchData(); // Refresh list to show updated score/status
                            setSelectedSubmissionId(null);
                        }}
                    />
                )}
            </main>

            <ConfirmationModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onConfirm={confirmDelete}
                title="Delete Question?"
                message="This will remove the question from the bank. Existing exams using this question will not be affected."
            />
        </div>
    );
}