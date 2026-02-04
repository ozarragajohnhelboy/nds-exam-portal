import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { BookOpen, Clock, CheckCircle, ArrowRight, Loader2, ClipboardList, Cloud } from 'lucide-react';
import StartExamModal from '../../components/candidate/StartExamModal';

const Dashboard = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [isStarting, setIsStarting] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(new Date().toLocaleTimeString());

  const navigate = useNavigate();

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const res = await api.get('/candidate/exams');
      setExams(res.data);
      setLastSyncedAt(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Failed to fetch exams");
    } finally {
      setLoading(false);
    }
  };

  // Helper: Format seconds to MM:SS or HH:MM
  const formatRemainingTime = (examId, defaultMinutes) => {
    const savedTime = localStorage.getItem(`time_left_${examId}`);
    if (!savedTime) return `${defaultMinutes}m`;

    const totalSeconds = parseInt(savedTime, 10);
    if (totalSeconds <= 0) return "00:00";

    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleActionClick = (exam) => {
    if (exam.status === 'IN_PROGRESS') {
      navigate(`/exam/${exam.id}`);
    } else {
      setSelectedExam(exam);
      setIsModalOpen(true);
    }
  };

  const handleConfirmStart = async () => {
    setIsStarting(true);
    try {
      await api.post(`/candidate/exams/${selectedExam.id}/start`);
      setIsModalOpen(false);
      navigate(`/exam/${selectedExam.id}`);
    } catch (err) {
      console.error(err);
      alert("System Error: Could not initialize exam session.");
    } finally {
      setIsStarting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-green-600 text-white border-green-700';
      case 'IN_PROGRESS':
        return 'bg-slate-800 text-white border-blue-500';
      default:
        return 'bg-gray-100 text-slate-900 border-gray-300';
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <Loader2 className="animate-spin text-slate-900 mb-4" size={48} />
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Synchronizing Assigned Tasks...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-12 px-6 animate-fadeIn">
      {/* NDS Industrial Header */}
      <header className="mb-12 border-l-8 border-slate-900 pl-8 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter">Candidate Dashboard</h1>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.3em]">Assessment Overview & Task Status</p>
        </div>

        {/* Updated Sync Status Indicator */}
        <div className="flex items-center gap-2 text-[9px] font-black text-green-600 uppercase tracking-widest bg-green-50 px-3 py-1 border border-green-200">
          <Cloud size={12} className="text-green-600" />
          List Updated: {lastSyncedAt}
        </div>
      </header>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {exams.length > 0 ? (
          exams.map((exam) => {
            const isStarted = exam.status === 'IN_PROGRESS';
            const remaining = formatRemainingTime(exam.id, exam.durationMinutes);

            return (
              <div key={exam.id} className="bg-white border-t-4 border-slate-400 shadow-xl flex flex-col justify-between group hover:border-slate-900 transition-all duration-300">
                <div className="p-6">
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 bg-slate-900 text-white">
                      <ClipboardList size={20} />
                    </div>
                    <span className={`text-[9px] font-black px-3 py-1 uppercase tracking-widest border-l-4 ${getStatusBadge(exam.status)}`}>
                      {exam.status.replace('_', ' ')}
                    </span>
                  </div>

                  <h3 className="text-xl font-black mb-1 text-slate-900 uppercase tracking-tight leading-tight">
                    {exam.title}
                  </h3>

                  {/* Progress / Time Logic */}
                  <div className="flex items-center justify-between mt-4 mb-8">
                    <div className="flex items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      <Clock size={14} className="mr-2" />
                      <span>{isStarted ? "Remaining" : "Duration"}: {remaining}</span>
                    </div>
                    {isStarted && (
                      <div className="text-[9px] font-black text-blue-600 uppercase bg-blue-50 px-2 py-0.5 rounded">
                        Active Session
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 pb-6">
                  {exam.status === 'COMPLETED' ? (
                    <div className="flex items-center justify-center gap-2 text-green-600 border-2 border-green-600 font-black text-xs uppercase tracking-widest py-3 bg-green-50">
                      <CheckCircle size={16} />
                      Assessment Complete
                    </div>
                  ) : (
                    <button
                      onClick={() => handleActionClick(exam)}
                      className={`w-full flex items-center justify-center gap-3 py-3 text-xs font-black uppercase tracking-[0.2em] shadow-md transition-all active:translate-y-px ${isStarted
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-200 text-slate-900'
                        }`}
                    >
                      {isStarted ? 'Resume Session' : 'Start Assessment'}
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-20 text-center bg-gray-50 border-4 border-dashed border-gray-200">
            <p className="text-slate-500 font-black uppercase tracking-widest text-sm opacity-50">No active assignments detected in registry.</p>
          </div>
        )}
      </div>

      <StartExamModal
        isOpen={isModalOpen}
        exam={selectedExam}
        isStarting={isStarting}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleConfirmStart}
      />
    </div>
  );
};

export default Dashboard;