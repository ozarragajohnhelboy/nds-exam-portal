import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { User, Copy, Check, ListChecks, Info, Search, X } from 'lucide-react';

export default function AssignExamForm({ onSuccess }) {
    const [exams, setExams] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(false);
    // Search States
    const [userSearch, setUserSearch] = useState('');
    const [examSearch, setExamSearch] = useState('');

    const [payload, setPayload] = useState({
        candidate_id: '',
        exam_id: ''
    });

    // Helper to format the date nicely
    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        // Returns "Jan 29, 2026"
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    // Helper to color-code statuses
    const getStatusStyle = (status) => {
        switch (status?.toUpperCase()) {
            case 'COMPLETED': return 'text-green-600 bg-green-50 border-green-100';
            case 'PENDING': return 'text-amber-600 bg-amber-50 border-amber-100';
            case 'EXPIRED': return 'text-red-600 bg-red-50 border-red-100';
            default: return 'text-gray-400 bg-gray-50 border-gray-100';
        }
    };

    useEffect(() => {
        // Fetch both exams and candidates on mount
        Promise.all([
            api.get('/interviewer/exams'),
            api.get('/interviewer/candidates')
        ]).then(([examsRes, candidatesRes]) => {
            setExams(examsRes.data);
            setCandidates(candidatesRes.data);
        });
    }, []);

    // Clear the selected ID if it's no longer in the filtered list
    useEffect(() => {
        if (payload.candidate_id && !filteredCandidates.find(c => c.id === payload.candidate_id)) {
            setPayload(prev => ({ ...prev, candidate_id: '' }));
        }
    }, [userSearch]);

    useEffect(() => {
        if (payload.exam_id && !filteredExams.find(e => e.id === payload.exam_id)) {
            setPayload(prev => ({ ...prev, exam_id: '' }));
        }
    }, [examSearch]);


    // Filter Logic
    const filteredCandidates = candidates.filter(c =>
        c.name.toLowerCase().includes(userSearch.toLowerCase()) ||
        c.email.toLowerCase().includes(userSearch.toLowerCase())
    );

    const filteredExams = exams.filter(e =>
        e.title.toLowerCase().includes(examSearch.toLowerCase())
    );

    const selectedExamData = exams.find(e => e.id === payload.exam_id);
    const selectedCandidate = candidates.find(c => c.id === payload.candidate_id);

    const handleAssign = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await api.post('/interviewer/assign', payload);
        } catch (err) {
            alert("Error: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleAssign} className="bg-white p-8 rounded-xl border shadow-sm space-y-6">
            {/* 1. Candidate Search & Select */}
            <div className="flex flex-col gap-2">
                <label className="text-xs font-bold text-gray-500 uppercase">1. Candidate</label>
                {/* 1. RELATIVE CONTAINER */}
                <div className="relative group shadow-sm">
                    {/* 2. SEARCH ICON (Left) */}
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={16} className="text-gray-400" />
                    </div>
                    {/* 3. THE INPUT (with padding on both sides) */}
                    <input
                        type="text"
                        className="block w-full pl-10 pr-10 py-2 border rounded-t-lg bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
                        placeholder="Search by name..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                    />
                    {/* 4. CLEAR BUTTON (Right - only shows if text exists) */}
                    {userSearch && (
                        <button
                            type="button"
                            onClick={() => {
                                setUserSearch('');
                                setPayload(prev => ({ ...prev, candidate_id: '' }));
                            }}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <div className="p-1 hover:bg-gray-200 rounded-full">
                                <X size={14} />
                            </div>
                        </button>
                    )}
                </div>
                <select
                    required
                    size={filteredCandidates.length > 0 ? 4 : 1}
                    className="w-full p-2 border rounded-b-md bg-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none overflow-y-auto"
                    value={payload.candidate_id}
                    onChange={e => setPayload({ ...payload, candidate_id: e.target.value })}
                >
                    {/* This empty option prevents auto-selection of the first real result */}
                    <option value="" className="hidden">-- Select a candidate --</option>
                    {filteredCandidates.length === 0 ? (
                        <option disabled>No candidates found</option>
                    ) : (
                        filteredCandidates.map(user => {
                            // 1. Define 'last' inside the map scope
                            const last = user.last_assignment;

                            // 2. Return the JSX element
                            return (
                                <option key={user.id} value={user.id}>
                                    {user.name} {`<${user.email}>`}
                                </option>
                            );
                        })
                    )}


                </select>
                {/* Detail view below the dropdown */}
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
                {/* 1. RELATIVE CONTAINER */}
                <div className="relative group shadow-sm">

                    {/* 2. SEARCH ICON (Left) */}
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={16} className="text-gray-400" />
                    </div>

                    {/* 3. THE INPUT (with padding on both sides) */}
                    <input
                        type="text"
                        className="block w-full pl-10 pr-10 py-2 border rounded-t-lg bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
                        placeholder="Search by template name..."
                        value={examSearch}
                        onChange={(e) => setExamSearch(e.target.value)}
                    />
                    {examSearch && (
                        <button
                            type="button"
                            onClick={() => {
                                setExamSearch('');
                                setPayload(prev => ({ ...prev, exam_id: '' }));
                            }}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <div className="p-1 hover:bg-gray-200 rounded-full">
                                <X size={14} />
                            </div>
                        </button>
                    )}
                </div>
                <select
                    required
                    size={filteredExams.length > 0 ? 3 : 1}
                    className="w-full p-2 border rounded-b-md bg-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    value={payload.exam_id}
                    onChange={e => setPayload({ ...payload, exam_id: e.target.value })}
                >

                    {/* This empty option prevents auto-selection of the first real result */}
                    <option value="" className="hidden">-- Select a Exam --</option>
                    {filteredExams.length === 0 ? (
                        <option disabled>No templates found</option>
                    ) : (
                        filteredExams.map(exam => (
                            <option key={exam.id} value={exam.id} className="p-2">
                                {exam.title} ({exam.questions?.length || 0} questions)
                            </option>
                        ))
                    )}
                </select>
            </div>


            {/* Question Preview Section */}
            {
                selectedExamData && (
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 animate-in fade-in duration-300">
                        <span className="text-xs font-bold text-blue-700 block mb-2 uppercase">
                            Questions in "{selectedExamData.title}":
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                            {/* 2. Check if questions exist and is an array */}
                            {selectedExamData.questions && selectedExamData.questions.length > 0 ? (
                                selectedExamData.questions.map((q, i) => (
                                    <div key={q.id || i} className="text-xs py-1 text-slate-600 truncate flex items-center gap-2">
                                        <span className="font-bold text-blue-400">{i + 1}.</span>
                                        {q.title}
                                        <span className="text-[8px] bg-white px-1 border rounded text-gray-400">
                                            {q.type}
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-slate-400 italic">No questions found in this template.</p>
                            )}
                        </div>
                    </div>
                )
            }
            <button
                disabled={loading || !selectedExamData || selectedExamData.questions?.length === 0 || !selectedCandidate}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
                <Check size={18} /> {loading ? 'Processing...' : 'Confirm Assignment'}
            </button>
        </form >
    );
}