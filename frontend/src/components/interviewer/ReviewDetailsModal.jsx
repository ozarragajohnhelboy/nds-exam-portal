import React, { useState, useEffect } from 'react';
import { X, Star, Award, ChevronLeft, ChevronRight, CheckCircle2, XCircle, Loader2, ThumbsUp, ThumbsDown } from 'lucide-react';
import api from '../../api/axios';

const ReviewDetailsModal = ({ submissionId, onClose, onUpdate }) => {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [currentIndex, setCurrentIndex] = useState(0);

    // Flat state to store results: { "uuid-123": 5, "uuid-456": 1 }
    const [evaluations, setEvaluations] = useState({});
    const [comments, setComments] = useState('');

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                const res = await api.get(`/interviewer/submissions/${submissionId}`);
                const payload = res.data;
                setData(payload);
                if (payload.interviewer_notes) setComments(payload.interviewer_notes);

                // 1) If there are stored manual ratings, hydrate from that (backwards compatible)
                if (payload.manual_ratings) {
                    const parsed = typeof payload.manual_ratings === 'string'
                        ? JSON.parse(payload.manual_ratings)
                        : payload.manual_ratings;
                    
                    if (parsed.stars || parsed.binaryScores) {
                        const flattened = { ...parsed.stars, ...parsed.binaryScores };
                        setEvaluations(flattened);
                    } else {
                        setEvaluations(parsed);
                    }
                    return;
                }

                // 2) Otherwise, default evaluations for non-CODING items
                //    use the auto-check flag from submission_answers.is_correct
                const autoEvaluations = {};
                const answers = payload.submission_answers || [];
                answers.forEach(ans => {
                    if (ans.question_type !== 'CODING') {
                        const isCorrect =
                            ans.is_correct === true ||
                            ans.is_correct === 1 ||
                            ans.is_correct === '1' ||
                            ans.is_correct === 'true';
                        autoEvaluations[ans.question_id] = isCorrect ? 1 : 0;
                    }
                });
                setEvaluations(autoEvaluations);
            } catch (err) {
                console.error("Error fetching submission details:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchDetails();
    }, [submissionId]);

    const handleFinalize = async () => {
        try {
            // The route expects: ratings: { "question_id": score }
            await api.post('/interviewer/scorecard', {
                submission_id: submissionId,
                ratings: evaluations, 
                comments
            });
            onUpdate();
            onClose();
        } catch (err) {
            alert("Failed to save evaluation. Ensure all IDs match.");
        }
    };

    if (loading) return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50">
            <Loader2 className="animate-spin text-white" size={48} />
        </div>
    );

    const answers = data?.submission_answers || [];
    const currentStep = answers[currentIndex];
    const currentId = currentStep?.question_id;

    const renderScorecardContent = () => {
        const isCoding = currentStep?.question_type === 'CODING';

        if (!isCoding) {
            return (
                <div className="space-y-4">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Manual Verification</p>
                    <div className="flex gap-4">
                        <button
                            onClick={() => setEvaluations({ ...evaluations, [currentId]: 1 })}
                            className={`flex-1 py-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${evaluations[currentId] === 1 ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-slate-100 text-slate-400'}`}
                        >
                            <ThumbsUp size={24} />
                            <span className="text-xs font-bold uppercase">Correct</span>
                        </button>
                        <button
                            onClick={() => setEvaluations({ ...evaluations, [currentId]: 0 })}
                            className={`flex-1 py-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${evaluations[currentId] === 0 ? 'bg-rose-50 border-rose-500 text-rose-700' : 'bg-white border-slate-100 text-slate-400'}`}
                        >
                            <ThumbsDown size={24} />
                            <span className="text-xs font-bold uppercase">Incorrect</span>
                        </button>
                    </div>
                </div>
            );
        }

        return (
            <div className="space-y-6">
                <div>
                    <div className="flex justify-between items-center mb-4">
                        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">Code Quality Rating</label>
                        <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                            {evaluations[currentId] || 0} / 5
                        </span>
                    </div>
                    <div className="flex gap-3 justify-center bg-slate-50 p-6 rounded-2xl">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                onClick={() => setEvaluations({ ...evaluations, [currentId]: star })}
                                className="transition-transform active:scale-90"
                            >
                                <Star
                                    size={32}
                                    fill={star <= (evaluations[currentId] || 0) ? "#6366f1" : "none"}
                                    color={star <= (evaluations[currentId] || 0) ? "#6366f1" : "#e2e8f0"}
                                />
                            </button>
                        ))}
                    </div>
                    <p className="text-[10px] text-slate-400 text-center mt-4 italic">1 star = 20% score | 5 stars = 100% score</p>
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-3xl w-full max-w-7xl h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                {/* Header */}
                <div className="px-8 py-5 border-b flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900">{data.candidate_name}</h2>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter mt-1">
                            {data.exam_title} • Current Selection: <span className="text-indigo-600 font-black">Question {currentIndex + 1}</span>
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X size={28} /></button>
                </div>

                <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-50">
                    {/* LEFT PANEL */}
                    <div className="flex-[2] flex flex-col bg-slate-900 overflow-hidden">
                        <div className="flex items-center justify-between px-8 py-4 bg-white/5 border-b border-white/5">
                            <div className="flex items-center gap-4">
                                <button disabled={currentIndex === 0} onClick={() => setCurrentIndex(prev => prev - 1)} className="p-2 bg-white/5 rounded-lg text-white disabled:opacity-20"><ChevronLeft /></button>
                                <span className="text-white font-mono text-sm tracking-widest">Q{currentIndex + 1} / {answers.length}</span>
                                <button disabled={currentIndex === answers.length - 1} onClick={() => setCurrentIndex(prev => prev + 1)} className="p-2 bg-white/5 rounded-lg text-white disabled:opacity-20"><ChevronRight /></button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-10 text-white">
                            <div className="mb-8">
                                <h3 className="text-2xl font-bold text-indigo-300 mb-2">{currentStep?.question_title}</h3>
                                <div
                                    className="text-lg text-slate-300 leading-relaxed"
                                    dangerouslySetInnerHTML={{ __html: currentStep?.question_content || '' }}
                                />
                            </div>
                            <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Submission</h4>
                            <pre className="p-6 bg-black/40 rounded-xl border border-slate-700 font-mono text-sm text-emerald-400 overflow-x-auto">
                                {currentStep?.submitted_code || "// No answer provided"}
                            </pre>
                        </div>
                    </div>

                    {/* RIGHT PANEL */}
                    <div className="flex-1 p-8 bg-white overflow-y-auto flex flex-col border-l border-slate-200">
                        <div className="mb-8">
                            <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2 mb-8">
                                <Award size={18} className="text-indigo-600" /> Evaluation
                            </h3>
                            {renderScorecardContent()}
                        </div>

                        <div className="mt-auto pt-6 border-t">
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-3">Interviewer Notes</label>
                            <textarea
                                rows="4"
                                value={comments}
                                onChange={(e) => setComments(e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 text-sm outline-none resize-none"
                                placeholder="Final thoughts..."
                            />
                            <button onClick={handleFinalize} className="w-full mt-6 bg-slate-900 text-white py-4 rounded-2xl font-black text-sm uppercase hover:bg-indigo-600 transition-all">
                                Finalize Evaluation
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReviewDetailsModal;