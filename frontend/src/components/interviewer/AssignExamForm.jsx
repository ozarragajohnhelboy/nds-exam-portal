import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { User, Copy, Check, ListChecks, Info, Search, X, PartyPopper, ExternalLink } from 'lucide-react';

export default function AssignExamForm({ onSuccess }) {
    const [exams, setExams] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(false);
    const [userSearch, setUserSearch] = useState('');
    const [examSearch, setExamSearch] = useState('');
    
    // Success Modal State
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [assignmentResult, setAssignmentResult] = useState(null);
    const [copied, setCopied] = useState(false);

    const [payload, setPayload] = useState({
        candidate_id: '',
        exam_id: ''
    });

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getStatusStyle = (status) => {
        switch (status?.toUpperCase()) {
            case 'COMPLETED': return 'text-green-600 bg-green-50 border-green-100';
            case 'PENDING': return 'text-amber-600 bg-amber-50 border-amber-100';
            case 'EXPIRED': return 'text-red-600 bg-red-50 border-red-100';
            default: return 'text-gray-400 bg-gray-50 border-gray-100';
        }
    };

    useEffect(() => {
        Promise.all([
            api.get('/interviewer/exams'),
            api.get('/interviewer/candidates')
        ]).then(([examsRes, candidatesRes]) => {
            setExams(examsRes.data);
            setCandidates(candidatesRes.data);
        });
    }, []);

    const filteredCandidates = candidates.filter(c =>
        c.name.toLowerCase().includes(userSearch.toLowerCase()) ||
        c.email.toLowerCase().includes(userSearch.toLowerCase())
    );

    const filteredExams = exams.filter(e =>
        e.title.toLowerCase().includes(examSearch.toLowerCase())
    );

    const selectedExamData = exams.find(e => e.id === payload.exam_id);
    const selectedCandidate = candidates.find(c => c.id === payload.candidate_id);

    const handleCopy = (text) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleAssign = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await api.post('/interviewer/assign', payload);
            setAssignmentResult(res.data); // Assuming backend returns { access_link, exam_title, candidate_name }
            setShowSuccessModal(true);
        } catch (err) {
            alert("Error: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    const closeAndReset = () => {
        setShowSuccessModal(false);
        setPayload({ candidate_id: '', exam_id: '' });
        setUserSearch('');
        setExamSearch('');
        if (onSuccess) onSuccess();
    };

    return (
        <div className="relative">
            <form onSubmit={handleAssign} className="bg-white p-8 rounded-xl border shadow-sm space-y-6">
                {/* 1. Candidate Search & Select */}
                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">1. Candidate</label>
                    <div className="relative group shadow-sm">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search size={16} className="text-gray-400" />
                        </div>
                        <input
                            type="text"
                            className="block w-full pl-10 pr-10 py-2 border rounded-t-lg bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
                            placeholder="Search by name..."
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                        />
                        {userSearch && (
                            <button
                                type="button"
                                onClick={() => setUserSearch('')}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                    <select
                        required
                        size={filteredCandidates.length > 0 ? 4 : 1}
                        className="w-full p-2 border rounded-b-md bg-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        value={payload.candidate_id}
                        onChange={e => setPayload({ ...payload, candidate_id: e.target.value })}
                    >
                        <option value="" className="hidden">-- Select a candidate --</option>
                        {filteredCandidates.map(user => (
                            <option key={user.id} value={user.id}>
                                {user.name} ({user.email})
                            </option>
                        ))}
                    </select>
                    {selectedCandidate?.last_assignment && (
                        <div className={`mt-2 flex items-center justify-between p-2 rounded border text-[11px] font-medium ${getStatusStyle(selectedCandidate.last_assignment.status)}`}>
                            <div className="flex items-center gap-2">
                                <Info size={14} />
                                <span>Last Assignment: {selectedCandidate.last_assignment.status}</span>
                            </div>
                            <span>{formatDate(selectedCandidate.last_assignment.date)}</span>
                        </div>
                    )}
                </div>

                {/* 2. Exam Search & Select */}
                <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                        <ListChecks size={14} /> 2. Find Exam Template
                    </label>
                    <div className="relative shadow-sm">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search size={16} className="text-gray-400" />
                        </div>
                        <input
                            type="text"
                            className="block w-full pl-10 pr-10 py-2 border rounded-t-lg bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="Search templates..."
                            value={examSearch}
                            onChange={(e) => setExamSearch(e.target.value)}
                        />
                    </div>
                    <select
                        required
                        size={filteredExams.length > 0 ? 3 : 1}
                        className="w-full p-2 border rounded-b-md bg-white shadow-sm outline-none"
                        value={payload.exam_id}
                        onChange={e => setPayload({ ...payload, exam_id: e.target.value })}
                    >
                        <option value="" className="hidden">-- Select an Exam --</option>
                        {filteredExams.map(exam => (
                            <option key={exam.id} value={exam.id}>
                                {exam.title} ({exam.questions?.length || 0} questions)
                            </option>
                        ))}
                    </select>
                </div>

                {selectedExamData && (
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 animate-in fade-in duration-300">
                        <span className="text-xs font-bold text-blue-700 block mb-2 uppercase">Preview:</span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                            {selectedExamData.questions?.map((q, i) => (
                                <div key={q.id || i} className="text-xs py-1 text-slate-600 truncate">
                                    <span className="font-bold text-blue-400">{i + 1}.</span> {q.title}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={loading || !selectedExamData || !selectedCandidate}
                    className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 transition-all"
                >
                    <Check size={18} /> {loading ? 'Assigning...' : 'Confirm Assignment'}
                </button>
            </form>

            {/* CONFIRMATION MODAL */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center animate-in zoom-in-95 duration-300">
                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <PartyPopper size={32} />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">Exam Assigned!</h2>
                        <p className="text-gray-500 text-sm mb-6">
                            <strong>{selectedCandidate?.name}</strong> has been assigned to take the <strong>{selectedExamData?.title}</strong> exam.
                        </p>

                        <button
                            onClick={closeAndReset}
                            className="w-full bg-slate-800 text-white py-3 rounded-xl font-semibold hover:bg-slate-900 transition-colors"
                        >
                            Go to Dashboard
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}