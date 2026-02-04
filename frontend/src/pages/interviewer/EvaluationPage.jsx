import React, { useState, useEffect, useMemo } from 'react';
import { FileText, Download, Filter, CheckCircle2, Clock, Award, Target, Search, Loader2, AlertCircle, Mail } from 'lucide-react';
import api from '../../api/axios';
import ReviewDetailsModal from '../../components/interviewer/ReviewDetailsModal';

const EvaluationsPage = () => {
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedSubId, setSelectedSubId] = useState(null);
    const [filterStatus, setFilterStatus] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');

    const fetchEvaluations = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await api.get('/interviewer/submissions');
            setSubmissions(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching evaluations", err);
            setError("Failed to load evaluations. Please try again later.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchEvaluations(); }, []);

    // Memoize filtered data for performance
    const filteredData = useMemo(() => {
        return submissions.filter(s => {
            const matchesSearch =
                (s.candidate_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
                (s.candidate_email?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
                (s.exam_title?.toLowerCase() || "").includes(searchTerm.toLowerCase());

            const matchesStatus = filterStatus === 'ALL' ? true : s.status === filterStatus;
            return matchesSearch && matchesStatus;
        });
    }, [submissions, searchTerm, filterStatus]);

    const getScoreBadge = (score, total) => {
        const percentage = total > 0 ? (score / total) * 100 : 0;
        if (percentage >= 80) return { label: 'Elite', icon: <Award size={12} />, classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        if (percentage >= 60) return { label: 'Qualified', icon: <CheckCircle2 size={12} />, classes: 'bg-blue-50 text-blue-700 border-blue-200' };
        if (percentage >= 40) return { label: 'Consider', icon: <Target size={12} />, classes: 'bg-amber-50 text-amber-700 border-amber-200' };
        return { label: 'Low', icon: <Clock size={12} />, classes: 'bg-slate-50 text-slate-500 border-slate-200' };
    };

    const downloadReport = () => {
        const headers = ["Candidate","Email", "Exam", "System Score %", "Ratio", "Manual Score", "Status"];
        const rows = filteredData.map(s => {
            const total = s.total_questions || 1;
            const pct = Math.round((s.score / total) * 100);
            return [
                `"${s.candidate_name}"`, // Quote to handle commas in names
                `"${s.candidate_email}"`,
                `"${s.exam_title}"`,
                `${pct}%`,
                `${s.score}/${total}`,
                s.manual_score ? `${Math.round((s.manual_score / total) * 100)}%` : 'N/A',
                s.status
            ].join(",");
        });

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csvContent);
        link.download = `evaluations_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
    };

    return (
        <div className="p-8 bg-gray-50 min-h-screen">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Candidate Evaluations</h1>
                    <p className="text-gray-500 text-sm">Review technical performance and manual interviewer ratings.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search candidate or exam..."
                            className="pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none w-64 shadow-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <select
                            className="pl-10 pr-8 py-2 bg-white border border-gray-200 rounded-lg text-sm appearance-none focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm cursor-pointer"
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="PENDING">Pending Review</option>
                            <option value="REVIEWED">Reviewed</option>
                        </select>
                    </div>
                    <button
                        onClick={downloadReport}
                        disabled={filteredData.length === 0}
                        className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm"
                    >
                        <Download size={16} /> Export
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <Loader2 className="animate-spin text-indigo-500" size={40} />
                        <p className="text-gray-500 font-medium">Fetching submissions...</p>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3 text-red-500">
                        <AlertCircle size={40} />
                        <p className="font-medium">{error}</p>
                        <button onClick={fetchEvaluations} className="text-indigo-600 underline text-sm">Retry</button>
                    </div>
                ) : filteredData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <Search size={40} className="mb-2 opacity-20" />
                        <p className="font-medium">No evaluations found matching your criteria.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-50/50 border-b border-gray-200">
                                <tr>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Candidate</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">System Performance</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Manual Score</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredData.map((sub) => {
                                    const total = sub.total_questions || 1;
                                    const percentage = Math.round((sub.score / total) * 100);
                                    const badge = getScoreBadge(sub.score, total);

                                    return (
                                        <tr key={sub.id} className="hover:bg-indigo-50/30 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-gray-900 group-hover:text-indigo-700 transition-colors">{sub.candidate_name}</div>
                                                <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                    <Mail size={12} className="opacity-70" /> {sub.candidate_email}
                                                </div>
                                                <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                    <FileText size={12} className="opacity-70" /> {sub.exam_title}
                                                </div>
                                            </td>

                                            <td className="px-6 py-4">
                                                <div className="flex flex-col gap-2">
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-lg font-black text-gray-900 w-12">
                                                            {percentage}%
                                                        </span>
                                                        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded border font-bold text-[10px] uppercase tracking-tighter ${badge.classes}`}>
                                                            {badge.icon}
                                                            <span>{badge.label}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-32 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                            <div
                                                                className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                                                                style={{ width: `${percentage}%` }}
                                                            ></div>
                                                        </div>
                                                        <span className="text-[10px] text-gray-400 font-mono font-bold uppercase">{sub.score} / {total} PTS</span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-center justify-center">
                                                    {sub.manual_score ? (
                                                        <div className="text-center">
                                                            <span className="text-sm font-black text-indigo-600">{Math.round((sub.manual_score / total) * 100)}%</span>
                                                            <div className="w-16 h-1 bg-gray-100 rounded-full mt-1 overflow-hidden">
                                                                <div className="bg-indigo-400 h-full" style={{ width: `${Math.round((sub.manual_score / total) * 100)}%` }}></div>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="px-2 py-1 rounded bg-gray-50 text-[10px] text-gray-400 font-bold border border-dashed border-gray-200">WAITING</span>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="px-6 py-4">
                                                {sub.status === 'REVIEWED' ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 text-[10px] font-black bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                                                        <CheckCircle2 size={12} /> REVIEWED
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-amber-600 text-[10px] font-black bg-amber-50 px-2.5 py-1 rounded-full border border-amber-100">
                                                        <Clock size={12} /> PENDING
                                                    </span>
                                                )}
                                            </td>

                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => setSelectedSubId(sub.id)}
                                                    className="inline-flex items-center gap-1.5 bg-gray-900 text-white hover:bg-indigo-600 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95"
                                                >
                                                    <FileText size={14} /> Review
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {selectedSubId && (
                <ReviewDetailsModal
                    submissionId={selectedSubId}
                    onClose={() => setSelectedSubId(null)}
                    onUpdate={() => { fetchEvaluations(); setSelectedSubId(null); }}
                />
            )}
        </div>
    );
};

export default EvaluationsPage;