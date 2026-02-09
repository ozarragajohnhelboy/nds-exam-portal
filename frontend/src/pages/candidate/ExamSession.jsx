import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor, { loader } from '@monaco-editor/react';
import api from '../../api/axios';
import {
    Play, Terminal, Clock, RotateCcw, CheckCircle2,
    XCircle, AlertTriangle, ArrowRight, ArrowLeft, Code2
} from 'lucide-react';

// Monaco CDN Config
loader.config({
    paths: { vs: '/monaco-editor/min/vs' },
});

// --- Sub-Renderers for Different Question Types ---

const MultipleChoiceRenderer = ({ question, value, onChange }) => {
    // 1. Determine if this question supports multiple answers
    const correctAnswersCount = question.options?.filter(opt => opt.is_correct === true).length || 0;
    const isMultiSelect = correctAnswersCount > 1;

    // 2. Normalize value: Ensure it's an array for state consistency
    const selectedValues = Array.isArray(value) ? value : (value ? [value] : []);

    const handleSelect = (optionText) => {
        if (isMultiSelect) {
            // Checkbox logic: Toggle the selection
            if (selectedValues.includes(optionText)) {
                onChange(selectedValues.filter(v => v !== optionText));
            } else {
                onChange([...selectedValues, optionText]);
            }
        } else {
            // Radio logic: Replace selection with a single item
            onChange([optionText]);
        }
    };

    return (
        <div className="flex-1 flex flex-col items-center justify-center p-12 bg-gray-50 overflow-y-auto">
            <div className="w-full max-w-2xl space-y-3">
                {/* Visual Indicator of mode */}
                <div className="mb-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    <div className={`w-2 h-2 rounded-full ${isMultiSelect ? 'bg-blue-500' : 'bg-amber-500'}`} />
                    {isMultiSelect ? "Multiple Selections Required" : "Select One Answer"}
                </div>

                {question.options?.map((option, index) => {
                    const optionText = typeof option === 'object' ? option.text : option;
                    const isSelected = selectedValues.includes(optionText);

                    return (
                        <button
                            key={index}
                            onClick={() => handleSelect(optionText)}
                            className={`w-full p-5 text-left border-2 transition-all flex items-center gap-4 group rounded-lg ${isSelected
                                ? 'border-[#001529] bg-[#001529] text-white shadow-lg translate-x-1'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                                }`}
                        >
                            {/* Checkbox vs Radio Shape */}
                            <span className={`w-10 h-10 flex items-center justify-center font-black border-2 transition-colors ${isMultiSelect ? 'rounded' : 'rounded-full'
                                } ${isSelected
                                    ? 'border-white/20 bg-white/10 text-white'
                                    : 'border-slate-100 bg-slate-50 text-slate-400 group-hover:bg-white'
                                }`}>
                                {isSelected ? <CheckCircle2 size={16} /> : String.fromCharCode(65 + index)}
                            </span>

                            <span className="font-bold text-sm tracking-tight flex-1">
                                {optionText}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

const IdentificationRenderer = ({ question, value, onChange }) => {
    return (
        <div className="flex-1 flex flex-col items-center justify-center p-12 bg-[#1e1e1e]">
            <div className="w-full max-w-xl">
                <div className="flex items-center gap-3 text-green-500 mb-4 font-mono text-[10px] uppercase tracking-widest">
                    <Terminal size={14} /> Your Answer
                </div>
                <input
                    type="text"
                    autoComplete="off"
                    spellCheck="false"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full bg-transparent border-b-2 border-slate-700 p-4 font-mono text-2xl text-white outline-none focus:border-green-500 transition-colors uppercase placeholder:text-slate-800"
                    placeholder="TYPE RESPONSE HERE..."
                    onPaste={(e) => e.preventDefault()}
                />
            </div>
        </div>
    );
};

// --- Modal Components ---

const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#001529]/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-white border-t-4 border-red-600 shadow-2xl">
                <div className="p-6">
                    <div className="flex items-center gap-3 mb-4 text-red-600">
                        <AlertTriangle size={24} />
                        <h3 className="text-lg font-black uppercase tracking-tight">{title}</h3>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed font-medium">{message}</p>
                </div>
                <div className="bg-gray-50 px-6 py-4 flex justify-end gap-3 border-t border-gray-100">
                    <button onClick={onClose} className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors">Cancel</button>
                    <button onClick={() => { onConfirm(); onClose(); }} className="bg-red-600 text-white px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-md">Confirm</button>
                </div>
            </div>
        </div>
    );
};

const SubmitModal = ({ isOpen, onClose, onConfirm, totalQuestions, passedTasks, questions = [], isAutoSubmit = false }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#001529]/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-white border-t-4 border-[#001529] shadow-2xl">
                <div className="p-6">
                    <div className="flex items-center gap-3 mb-4 text-[#001529]">
                        {isAutoSubmit ? <AlertTriangle size={24} className="text-red-600" /> : <CheckCircle2 size={24} />}
                        <h3 className="text-lg font-black uppercase tracking-tight">
                            {isAutoSubmit ? "Time Expired" : "Final Assessment Review"}
                        </h3>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded mb-6 overflow-hidden">
                        <div className="px-4 py-2 border-b border-slate-200 bg-slate-100 flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-slate-500">Assessment Checklist</span>
                            <span className="text-[10px] font-black text-[#001529]">{Object.values(passedTasks).filter(task => task.completed).length} / {totalQuestions} Verified</span>
                        </div>
                        <div className="max-h-60 overflow-y-auto font-mono custom-scrollbar">
                            {/* Updated to map through objects: { id, title } */}
                            {questions.map((q, index) => (
                                <div key={q.id} className="flex items-center justify-between px-4 py-3 border-b border-slate-100 last:border-0 bg-white text-xs font-bold gap-4">
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-[9px] text-slate-400 uppercase">Question {(index + 1).toString().padStart(2, '0')}</span>
                                        <span className="text-slate-800 truncate uppercase tracking-tight">
                                            {q.title || "Untitled Resource"}
                                        </span>
                                    </div>

                                    {/* Check if the ID exists in the passedTasks array */}
                                    {passedTasks[q.id]?.completed ? (
                                        <div className="flex items-center gap-1.5 text-green-600 shrink-0">
                                            <span className="text-[9px] font-black uppercase">Complete</span>
                                            <CheckCircle2 size={14} />
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-amber-500 shrink-0">
                                            <span className="text-[9px] font-black uppercase">Pending</span>
                                            <AlertTriangle size={14} />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed font-medium">
                        {isAutoSubmit ? "Time has expired. Current progress will be locked." : "Confirm final submission? Your access to this session will be revoked."}
                    </p>
                </div>
                <div className="bg-gray-50 px-6 py-4 flex justify-end gap-3 border-t border-gray-100">
                    {!isAutoSubmit && (
                        <button onClick={onClose} className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600">Back</button>
                    )}
                    <button onClick={onConfirm} className="bg-[#001529] text-white px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all">
                        {isAutoSubmit ? "Lock & Submit" : "Confirm Final Submission"}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main Component ---
const ExamSession = () => {
    const { examId, questionId } = useParams();
    const navigate = useNavigate();
    const hasAutoSubmitted = useRef(false);

    // SECURITY REFS
    const isInternalAction = useRef(false);
    const internalBuffer = useRef("");

    const [question, setQuestion] = useState(null);
    const [examMeta, setExamMeta] = useState(null);
    const [code, setCode] = useState('// Initializing system...');
    const [answer, setAnswer] = useState("");
    const [results, setResults] = useState(null);
    const [passedTasks, setPassedTasks] = useState({});
    const [isExecuting, setIsExecuting] = useState(false);
    const [timeLeft, setTimeLeft] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isResetModalOpen, setIsResetModalOpen] = useState(false);
    const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
    const [syncStatus, setSyncStatus] = useState('synced');
    const [resetVersion, setResetVersion] = useState(0);
    const [warnings, setWarnings] = useState(0);
    const [userId, setUserId] = useState(null);
    const [isSystemReady, setIsSystemReady] = useState(true);
    const [systemError, setSystemError] = useState(null);


    const examQuestions = examMeta?.questions || [];
    const currentIndex = examQuestions.findIndex(q => q.id === questionId) || 0;

    const nextQuestionId = examQuestions[currentIndex + 1]?.id;
    const prevQuestionId = examQuestions[currentIndex - 1]?.id;

    useEffect(() => {
        const initializeSession = async () => {
            if (!examId) return;

            if (question && question.id === questionId && examMeta) return;

            setIsLoading(true);
            try {
                // SYSTEM HEALTH CHECK
                try {
                    await api.get('/candidate/health-check');
                } catch (healthErr) {
                    console.warn("Execution system is offline");
                    setIsSystemReady(false);
                    setSystemError("The code execution engine is currently offline. You can still write code, but cannot run tests.");
                }

                // FETCH EXAM DATA
                const metaRes = await api.get(`/candidate/exams/${examId}/start?cb=${Date.now()}`);
                const meta = metaRes.data;

                if (!meta || !meta.questions || meta.questions.length === 0) {
                    navigate('/dashboard');
                    return;
                }

                setExamMeta(meta);
                setUserId(meta.userId || meta.candidateId || 'anonymous');

                const savedPasses = localStorage.getItem(`passed_tasks_${examId}`);
                if (savedPasses) {
                    setPassedTasks(JSON.parse(savedPasses));
                } else {
                    // If first time, initialize all questions as not completed
                    const initialPasses = {};
                    meta.questions.forEach(q => {
                        initialPasses[q.id] = { completed: false, is_correct: false };
                    });
                    setPassedTasks(initialPasses);
                }

                const savedTime = localStorage.getItem(`time_left_${examId}`);
                setTimeLeft(savedTime ? parseInt(savedTime, 10) : meta.duration);

                if (!questionId) {
                    const firstId = meta.questions[0].id;
                    navigate(`/exam/${examId}/q/${firstId}`, { replace: true });
                    return;
                }

                const qRes = await api.get(`/candidate/exams/${examId}/q/${questionId}`);
                const qData = qRes.data;
                setQuestion(qData);


                if (qData.type === 'CODING') {
                    const savedDraft = localStorage.getItem(`draft_${examId}_${questionId}`);
                    setCode(savedDraft || qData.starterCode || '// Write solution here');
                } else {
                    const savedAnswer = localStorage.getItem(`answer_${examId}_${questionId}`);
                    if (savedAnswer) {
                        try {
                            // Check if it's a JSON array string
                            setAnswer(JSON.parse(savedAnswer));
                        } catch {
                            setAnswer(savedAnswer);
                        }
                    } else {
                        setAnswer(qData.type === 'MULTIPLE_CHOICE' ? [] : "");
                    }
                }

                setResults(null);
            } catch (err) {
                console.error("Session Error:", err);
            } finally {
                setIsLoading(false);
            }
        };
        initializeSession();
    }, [examId, questionId, navigate]);

    useEffect(() => {
        if (timeLeft === null || !examMeta) return;
        if (timeLeft <= 0 && !hasAutoSubmitted.current) {
            setIsSubmitModalOpen(true);
            return;
        }
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                const next = prev - 1;
                localStorage.setItem(`time_left_${examId}`, next.toString());
                return next;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [timeLeft, examId, examMeta]);

    useEffect(() => {
        const handleSecurityBreach = () => {
            if (isInternalAction.current) return;
            setWarnings(prev => {
                const newCount = prev + 1;
                api.post(`/candidate/exams/${examId}/log-event`, {
                    userId: userId,
                    type: 'TAB_BLUR',
                    timestamp: new Date().toISOString(),
                    questionId: questionId,
                    warningCount: newCount
                }).catch(() => { });
                return newCount;
            });
        };
        const onVisibilityChange = () => { if (document.visibilityState === 'hidden') handleSecurityBreach(); };
        const onBlur = () => handleSecurityBreach();
        window.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('blur', onBlur);
        };
    }, [examId, questionId, userId]);

    const handleValueChange = (newValue) => {
        setSyncStatus('saving');
        if (question.type === 'CODING') {
            setCode(newValue || '');
            localStorage.setItem(`draft_${examId}_${questionId}`, newValue || '');
        } else {
            setAnswer(newValue || '');
            const storageValue = Array.isArray(newValue) ? JSON.stringify(newValue) : newValue;
            localStorage.setItem(`answer_${examId}_${questionId}`, storageValue || '');
        }
        setTimeout(() => setSyncStatus('synced'), 600);
    };

    const handleConfirmReset = () => {
        if (question.type === 'CODING') {
            const template = question?.starterCode || '// Write solution here';
            setCode(template);
            localStorage.removeItem(`draft_${examId}_${questionId}`);
        } else {
            setAnswer("");
            localStorage.removeItem(`answer_${examId}_${questionId}`);
        }
        setResults(null);
        setResetVersion(prev => prev + 1);

        setPassedTasks(prev => {
            const next = { ...prev };
            delete next[questionId];
            localStorage.setItem(`passed_tasks_${examId}`, JSON.stringify(next));
            return next;
        });
    };


    const handleRunCode = async () => {
        setIsExecuting(true);
        setResults(null); // Clear previous results before running

        try {
            // 1. Determine the logic path
            const isCoding = question.type === 'CODING';
            const endpoint = isCoding ? '/candidate/execute' : '/candidate/validate-answer';

            // 2. Build the specific payload
            const payload = {
                questionId: questionId,
                language: question.language,
                ...(isCoding ? { code } : { answer: Array.isArray(answer) ? answer : answer }),
            };

            const res = await api.post(endpoint, payload);
            let data = null;

            // --- Awaitable Polling Logic ---
            if (isCoding && res.data?.jobId) {
                const rawJobId = res.data.jobId;
                const jobId = typeof rawJobId === 'object' ? rawJobId.id : rawJobId;

                if (!jobId) throw new Error("Job ID missing from server response");

                data = await new Promise((resolve, reject) => {
                    const pollInterval = setInterval(async () => {
                        try {
                            const statusRes = await api.get(`/candidate/job-status/${jobId}?t=${Date.now()}`, {
                                headers: {
                                    'Cache-Control': 'no-cache',
                                    'Pragma': 'no-cache',
                                    'Expires': '0',
                                }
                            });
                            const job = statusRes.data;

                            if (job.status === 'completed') {
                                clearInterval(pollInterval);
                                resolve(job.results); // Resolve with the actual test results
                            } else if (job.status === 'failed') {
                                clearInterval(pollInterval);
                                reject(new Error(job.reason || "Execution failed"));
                            }
                        } catch (err) {
                            clearInterval(pollInterval);
                            reject(err);
                        }
                    }, 1500);
                });
            } else {
                // If not coding, data is returned immediately
                data = res.data;
            }

            if (!data) {
                throw new Error("No data received from execution engine.");
            }

            // 3. Update the Results UI
            setResults(data);

            // 4. Mark task as complete and correct
            setPassedTasks(prev => {
                const isCorrect = isCoding
                    ? data.passed === data.total && data.total > 0
                    : data.passed > 0;

                const next = {
                    ...prev,
                    [questionId]: {
                        completed: true,
                        is_correct: isCorrect,
                        raw: data.details
                    }
                };
                localStorage.setItem(`passed_tasks_${examId}`, JSON.stringify(next));
                return next;
            });
        } catch (err) {
            console.error("Validation Error:", err);
            // Fallback for network or server errors
            setResults({
                passed: 0,
                total: 1,
                details: [{
                    name: "System Error",
                    passed: false,
                    error: err.response?.data?.error || "Validation service unreachable."
                }]
            });
        } finally {
            setIsExecuting(false);
        }
    };

    const handleFinalCommit = async () => {
        hasAutoSubmitted.current = true;

        // Map through all questions to build the final report
        const answersPayload = examMeta.questions.map(q => {
            // Retrieve the latest code/answer from local storage
            const savedValue = q.type === 'CODING'
                ? localStorage.getItem(`draft_${examId}_${q.id}`)
                : localStorage.getItem(`answer_${examId}_${q.id}`);

            const status = passedTasks[q.id] || { completed: false, is_correct: false, raw: "" };

            return {
                question_id: q.id,
                answer: savedValue || "",
                raw: status.raw,
                is_correct: status.is_correct,
                is_completed: status.completed
            };
        });

        if (answersPayload.length === 0) {
            alert("Cannot submit an empty assessment.");
            return;
        }
        try {
            await api.post(`/candidate/exams/${examId}/submit`, { answers: answersPayload });
            localStorage.clear();
            navigate('/candidate/success');
        } catch (err) {
            alert("Final sync failed.");
        } finally {
            setIsSubmitModalOpen(false);
        }
    };

    const navigateToTask = (id) => navigate(`/exam/${examId}/q/${id}`);

    if (isLoading || !examMeta || !question) return <LoadingScreen />;

    return (
        <div className="flex flex-col h-screen bg-white overflow-hidden text-[#001529]">
            {/* Health Warning Banner */}
            {!isSystemReady && (
                <div className="bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest py-1 px-6 flex items-center gap-2">
                    <AlertTriangle size={12} /> {systemError}
                </div>
            )}
            {/* Header */}
            <header className="h-14 bg-[#001529] border-b border-white/10 flex items-center justify-between px-6 shrink-0">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Category: {question.type} // Task {currentIndex + 1} of {examMeta.questions.length}
                </span>
                <div className="flex items-center gap-6">
                    <div className={`flex items-center gap-2 font-mono text-sm font-bold ${timeLeft < 300 ? 'text-red-500 animate-pulse' : 'text-yellow-500'}`}>
                        <Clock size={14} />
                        <span>{Math.floor(Math.max(0, timeLeft) / 60)}:{(Math.max(0, timeLeft) % 60).toString().padStart(2, '0')}</span>
                    </div>
                    <button onClick={() => setIsSubmitModalOpen(true)} className="bg-white text-[#001529] px-4 py-1.5 text-[10px] font-black uppercase tracking-widest hover:bg-slate-200">
                        Complete Assessment
                    </button>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden">
                {/* Sidebar */}
                <aside className="w-2/5 flex flex-col border-r-4 border-slate-200 bg-gray-50 overflow-hidden">
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div className="flex justify-between items-start mb-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">
                                Requirement
                            </span>

                            {/* Language Badge for Coding Tasks */}
                            {question.type === 'CODING' && question.language && (
                                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-nds-navy/5 border border-nds-navy/10 rounded-sm">
                                    <Code2 size={10} className="text-nds-steel" />
                                    <span className="text-[9px] font-black text-nds-navy uppercase tracking-widest">
                                        {question.language}
                                    </span>
                                </div>
                            )}
                        </div>
                        <h2 className="text-xl font-black uppercase tracking-tight mb-4">{question.title}</h2>
                        <div className="prose prose-slate max-w-none text-sm leading-relaxed mb-8" dangerouslySetInnerHTML={{ __html: question.content }} />

                        {results && (
                            <div className="mt-8 space-y-4 diagnostic-animate">
                                {/* Header and Status - Always visible for feedback */}
                                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                    <div className="flex items-center gap-2 text-[#001529]">
                                        <Terminal size={16} />
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                            {question.type === 'CODING' ? 'Unit Test Output' : 'System Status'}
                                        </span>
                                    </div>
                                </div>

                                {/* --- CODING SPECIFIC RESULTS --- */}
                                {question.type === 'CODING' ? (
                                    <>
                                        {/* Score Hero - Only for Coding */}
                                        <div className="flex items-baseline gap-2">
                                            <h3 className="text-4xl font-black italic tracking-tighter text-[#001529]">
                                                {results.passed}<span className="text-slate-300 text-2xl mx-1">/</span>{results.total}
                                            </h3>
                                            <span className="text-[10px] font-black text-slate-400 uppercase">
                                                Test Cases Passed
                                            </span>
                                        </div>

                                        {/* Detailed Test Case Comparison */}
                                        <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar pr-2">
                                            {results.details?.map((test, idx) => (
                                                <div key={idx} className={`flex flex-col p-4 border rounded-sm shadow-sm transition-colors ${test.passed ? 'border-slate-100 bg-white' : 'border-red-100 bg-red-50/30'
                                                    }`}>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="flex flex-col">
                                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Case #{idx + 1}</span>
                                                            <p className="text-xs font-black text-slate-800 uppercase tracking-tight">{test.name}</p>
                                                        </div>
                                                        {test.passed ? (
                                                            <CheckCircle2 size={16} className="text-green-500 shrink-0" />
                                                        ) : (
                                                            <XCircle size={16} className="text-red-500 shrink-0" />
                                                        )}
                                                    </div>

                                                    <div className="space-y-2 font-mono text-[10px]">
                                                        <div>
                                                            <span className="text-slate-400 uppercase font-bold text-[8px] block mb-1">Input</span>
                                                            <div className="bg-slate-100 p-2 rounded text-slate-700 break-all">{test.input || 'N/A'}</div>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <div>
                                                                <span className="text-slate-400 uppercase font-bold text-[8px] block mb-1">Expected</span>
                                                                <div className="bg-slate-100 p-2 rounded text-slate-600 border border-slate-200">{test.expected}</div>
                                                            </div>
                                                            <div>
                                                                <span className={`${test.passed ? 'text-green-500' : 'text-red-500'} uppercase font-bold text-[8px] block mb-1`}>Actual</span>
                                                                <div className={`p-2 rounded border ${test.passed ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                                                                    {test.actual !== undefined ? test.actual.toString() : 'null'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    /* --- MCQ/ID SPECIFIC FEEDBACK (Minimalist) --- */
                                    <div className={`p-4 rounded border-l-4 'bg-green-50 border-green-500 text-green-700'`}>
                                        <p className="text-xs font-bold uppercase tracking-tight">
                                            Answer recorded successfully.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="h-16 bg-white border-t border-slate-200 flex items-center justify-between px-6 shrink-0">
                        <button onClick={() => navigateToTask(prevQuestionId)} disabled={!prevQuestionId} className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-[#001529] disabled:opacity-0 flex items-center gap-2">
                            <ArrowLeft size={14} /> Previous
                        </button>
                        <div className="flex items-center gap-3">
                            {examMeta.questions.map((q) => (
                                <div key={q.id} onClick={() => navigateToTask(q.id)} className="cursor-pointer">
                                    {passedTasks[q.id]?.completed ? (
                                        <CheckCircle2 size={16} className="text-green-500" />
                                    ) : (
                                        <div className={`transition-all rounded-full ${q.id === questionId ? 'w-3 h-3 bg-[#001529] ring-4 ring-slate-100' : 'w-2 h-2 bg-slate-200'}`} />
                                    )}
                                </div>
                            ))}
                        </div>
                        {nextQuestionId ? (
                            <button onClick={() => navigateToTask(nextQuestionId)} className="text-[10px] font-black uppercase tracking-widest text-[#001529] flex items-center gap-2">
                                Next <ArrowRight size={14} />
                            </button>
                        ) : <span className="text-[10px] font-black uppercase text-green-600">Final Task</span>}
                    </div>
                </aside>

                {/* Dynamic Content Main */}
                <main className="flex-1 flex flex-col bg-white">
                    <div className="flex-1 relative" onContextMenu={(e) => e.preventDefault()}>
                        {question.type === 'CODING' && (
                            <Editor
                                key={`${resetVersion}-${question.language}`} // forces re-mount if language changes
                                height="100%"
                                // DYNAMIC LANGUAGE DETECTION
                                language={question.language?.toLowerCase() || 'javascript'}
                                theme="vs-dark"
                                value={code}
                                onChange={handleValueChange}
                                options={{
                                    minimap: { enabled: false },
                                    fontSize: 14,
                                    contextmenu: false,
                                    quickSuggestions: false,
                                    wordBasedSuggestions: false,
                                }}
                                onMount={(editor, monaco) => {
                                    editor.onKeyDown((e) => {
                                        const { keyCode, ctrlKey, metaKey } = e;
                                        if ((ctrlKey || metaKey) && keyCode === monaco.KeyCode.KeyV) {
                                            e.preventDefault();
                                            if (internalBuffer.current) {
                                                const selection = editor.getSelection();
                                                editor.executeEdits("internal-paste", [{ range: selection, text: internalBuffer.current }]);
                                            }
                                        }
                                        if ((ctrlKey || metaKey) && keyCode === monaco.KeyCode.KeyC) {
                                            const text = editor.getModel().getValueInRange(editor.getSelection());
                                            if (text) internalBuffer.current = text;
                                        }
                                    });
                                }}
                            />
                        )}

                        {question.type === 'MULTIPLE_CHOICE' && (
                            <MultipleChoiceRenderer
                                question={question}
                                value={answer}
                                onChange={handleValueChange}
                            />
                        )}

                        {question.type === 'IDENTIFICATION' && (
                            <IdentificationRenderer
                                question={question}
                                value={answer}
                                onChange={handleValueChange}
                            />
                        )}
                    </div>

                    {/* Footer Controls */}
                    <div className="p-4 bg-[#001529] border-t border-white/5 flex justify-between items-center shrink-0">
                        <button onClick={() => setIsResetModalOpen(true)} className="flex items-center gap-2 text-red-400 text-[10px] font-black uppercase tracking-widest">
                            <RotateCcw size={14} /> Reset
                        </button>
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2 px-3 py-1 border border-white/10 rounded-full">
                                <div className={`w-1.5 h-1.5 rounded-full ${syncStatus === 'saving' ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">ONLINE</span>
                            </div>

                            {/* Logic to show button for all types, but change the text */}
                            <button
                                onClick={handleRunCode}
                                disabled={isExecuting || !isSystemReady}
                                className="bg-white text-[#001529] px-8 py-2.5 font-black uppercase text-[11px] tracking-[0.2em] flex items-center gap-2 hover:bg-slate-200 disabled:opacity-50"
                            >
                                {isExecuting ? (
                                    <div className="w-4 h-4 border-2 border-[#001529] border-t-transparent animate-spin rounded-full" />
                                ) : (
                                    <Play size={14} />
                                )}
                                {question.type === 'CODING' ? 'Run Code' : 'Submit Answer'}
                            </button>
                        </div>
                    </div>
                </main>
            </div>

            <ConfirmModal isOpen={isResetModalOpen} onClose={() => setIsResetModalOpen(false)} onConfirm={handleConfirmReset} title="Reset Question" message={`Your answer for "${question.title}" will be wiped from server.`} />
            <SubmitModal
                isOpen={isSubmitModalOpen}
                onClose={() => setIsSubmitModalOpen(false)}
                onConfirm={handleFinalCommit}
                totalQuestions={examMeta.questions.length}
                passedTasks={passedTasks}
                questions={examQuestions}
                isAutoSubmit={timeLeft <= 0}
            />
        </div>
    );
};

const LoadingScreen = () => (
    <div className="h-screen bg-[#001529] flex flex-col items-center justify-center">
        <div className="w-16 h-1 bg-white animate-pulse mb-4" />
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-white">Authenticating Secure Link...</p>
    </div>
);

export default ExamSession;