import React, { useState, useEffect } from 'react';
import { Trash2, Plus, Save, LayoutList, Search, X, Edit3, Clock } from 'lucide-react';
import api from '../../api/axios';

export default function ExamCreator({ questionBank, onSuccess }) {
    // --- State for Creator ---
    const [title, setTitle] = useState('');
    const [selectedIds, setSelectedIds] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);
    const [editingExam, setEditingExam] = useState(null);
    const [duration, setDuration] = useState(60);
    const [description, setDescription] = useState('');

    // --- State for Template List ---
    const [exams, setExams] = useState([]);
    const [templateSearch, setTemplateSearch] = useState('');

    const fetchExams = async () => {
        try {
            const res = await api.get('/interviewer/exams');
            setExams(res.data);
        } catch (err) {
            console.error("Failed to fetch exams", err);
        }
    };

    useEffect(() => {
        fetchExams();
    }, []);

    // Sync form when editingExam changes
    useEffect(() => {
        if (editingExam) {
            setTitle(editingExam.title);
            setDescription(editingExam.description || '');
            setDuration(editingExam.duration || 60);
            setSelectedIds(editingExam.questions.map(q => q.id));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [editingExam]);

    // --- Logic ---
    const filteredBank = questionBank.filter(q =>
        q.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.type.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredTemplates = exams.filter(e =>
        e.title.toLowerCase().includes(templateSearch.toLowerCase())
    );

    const toggleQuestion = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
        );
    };

    const handleSaveExam = async () => {
        if (!title || selectedIds.length === 0 || !duration) return alert("Missing title, questions, or duration.");
        setLoading(true);

        setLoading(true);
        const payload = {
            title,
            description,
            duration: parseInt(duration),
            question_ids: selectedIds
        };

        try {
            if (editingExam?.id) {
                await api.put(`/interviewer/exams/${editingExam.id}`, payload);
            } else {
                await api.post('/interviewer/exams', payload);
            }
            handleCancel();
            fetchExams();
            if (onSuccess) onSuccess();
        } catch (err) {
            alert("Error saving exam");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Permanently delete this template?")) return;
        try {
            await api.delete(`/interviewer/exams/${id}`);
            fetchExams();
        } catch (err) {
            alert(err.response?.data?.error || "Error deleting exam");
        }
    };

    const handleCancel = () => {
        setEditingExam(null);
        setTitle('');
        setDescription('');
        setDuration(60); // Reset duration to 60
        setSelectedIds([]);
    };

    return (
        <div className="space-y-12">
            {/* --- SECTION 1: CREATOR/EDITOR --- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Side: Question Bank */}
                <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col h-[500px]">
                    <div className="mb-4">
                        <h3 className="font-bold text-lg text-gray-800">1. Select Questions</h3>
                        <div className="relative mt-2">
                            <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                            <input
                                type="text"
                                placeholder="Search questions..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-10 py-2 bg-gray-50 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                        {filteredBank.map(q => {
                            const isSelected = selectedIds.includes(q.id);
                            return (
                                <div key={q.id} className={`flex justify-between items-center p-3 border rounded-lg ${isSelected ? 'border-blue-500 bg-blue-50' : ''}`}>
                                    <div className="truncate mr-4">
                                        <p className="font-semibold text-sm truncate">{q.title}</p>
                                        <span className="text-[10px] uppercase font-bold text-gray-400">{q.type}</span>
                                    </div>
                                    <button onClick={() => toggleQuestion(q.id)} className={`p-1.5 rounded-full ${isSelected ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                                        {isSelected ? <Trash2 size={16} /> : <Plus size={16} />}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Right Side: Details */}
                <div className={`p-6 rounded-xl border transition-all ${editingExam ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-300'}`}>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold text-lg text-gray-800">{editingExam ? "Edit Template" : "Exam Details"}</h3>
                        {editingExam && <button onClick={handleCancel} className="text-xs font-bold text-red-500 underline">CANCEL</button>}
                    </div>
                    <div className="space-y-4 mb-6">
                        <div>
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Exam Title</label>
                            <input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Data Analyst Assessment"
                                className="w-full p-3 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Description</label>
                            <textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Briefly describe the purpose of this exam..."
                                rows="3"
                                className="w-full p-3 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white resize-none"
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Duration (Minutes)</label>
                            <div className="relative">
                                <Clock className="absolute left-3 top-3 text-gray-400" size={18} />
                                <input
                                    type="number"
                                    min="1"
                                    value={duration}
                                    onChange={(e) => setDuration(e.target.value)}
                                    className="w-full pl-10 pr-3 py-3 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                                />
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 mb-6 max-h-[200px] overflow-y-auto">
                        {selectedIds.map((id, idx) => {
                            const q = questionBank.find(qb => qb.id === id);
                            return q ? (
                                <div key={id} className="bg-white p-2 rounded border flex justify-between items-center">
                                    <span className="text-sm truncate">{idx + 1}. {q.title}</span>
                                    <X size={14} className="text-gray-400 cursor-pointer" onClick={() => toggleQuestion(id)} />
                                </div>
                            ) : null;
                        })}
                    </div>
                    <button
                        disabled={loading || !title || selectedIds.length === 0}
                        onClick={handleSaveExam}
                        className={`w-full py-4 rounded-xl font-bold text-white shadow-lg transition-transform active:scale-95 ${editingExam ? 'bg-amber-600' : 'bg-blue-600'}`}
                    >
                        {loading ? 'Saving...' : editingExam ? 'Update Template' : 'Create Template'}
                    </button>
                </div>
            </div>

            {/* --- SECTION 2: EXISTING TEMPLATES --- */}
            <div className="bg-white p-8 rounded-2xl border shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div>
                        <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                            <LayoutList className="text-blue-600" /> Manage Templates
                        </h3>
                        <p className="text-sm text-gray-500">View or modify your existing exam structures.</p>
                    </div>

                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search templates..."
                            value={templateSearch}
                            onChange={(e) => setTemplateSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border rounded-full text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {filteredTemplates.map(exam => (
                        <div key={exam.id} className="border rounded-xl p-5 hover:border-blue-300 transition-colors group relative">
                            <div className="flex justify-between items-start mb-4">
                                <div className="max-w-[70%]">
                                    <h4 className="font-bold text-gray-800 truncate" title={exam.title}>{exam.title}</h4>
                                    <div className="flex items-center gap-1 text-gray-400 text-[10px] mt-1">
                                        <Clock size={10} />
                                        {new Date(exam.created_at).toLocaleDateString()}
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    <button
                                        onClick={() => setEditingExam(exam)}
                                        className="p-2 bg-gray-50 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(exam.id)}
                                        className="p-2 bg-gray-50 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>

                            <div className="text-[11px] text-gray-500 bg-gray-50 p-2 rounded-lg">
                                <strong>Questions:</strong> {exam.questions?.length || 0} items
                            </div>
                        </div>
                    ))}
                    {filteredTemplates.length === 0 && (
                        <div className="col-span-full py-12 text-center text-gray-400 italic border-2 border-dashed rounded-xl">
                            No templates found matching your search.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}