import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';

const StartExamModal = ({ isOpen, onClose, onConfirm, exam }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="bg-amber-50 p-6 border-b border-amber-100 flex items-center gap-4">
          <div className="p-3 bg-amber-100 rounded-full">
            <AlertTriangle className="text-amber-600" size={28} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Confirm Exam Start</h2>
            <p className="text-amber-700 text-sm font-medium">Please read carefully</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-gray-600">
            You are about to start the <span className="font-bold text-gray-800">{exam?.title}</span>. 
            Once you click "Start Now", the following rules apply:
          </p>
          
          <ul className="space-y-3">
            <li className="flex items-start gap-3 text-sm text-gray-700">
              <Clock size={18} className="text-blue-500 mt-0.5 shrink-0" />
              <span><strong>Timed Session:</strong> You have {exam?.durationMinutes} minutes. The timer cannot be paused.</span>
            </li>
            <li className="flex items-start gap-3 text-sm text-gray-700">
              <ShieldCheck size={18} className="text-blue-500 mt-0.5 shrink-0" />
              <span><strong>Auto-Submit:</strong> When the timer hits zero, your code and answers will be automatically submitted.</span>
            </li>
          </ul>

          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 text-xs text-gray-500">
            <strong>Pro Tip:</strong> Ensure you have a stable internet connection and a quiet environment. Your session is monitored for integrity.
          </div>
        </div>

        {/* Actions */}
        <div className="p-6 bg-gray-50 flex flex-col sm:flex-row gap-3">
          <button 
            onClick={onClose}
            className="flex-1 px-4 py-2 text-gray-700 font-medium hover:bg-gray-200 rounded-md transition"
          >
            Cancel
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 px-4 py-2 bg-blue-600 text-white font-bold hover:bg-blue-700 rounded-md shadow-lg shadow-blue-200 transition"
          >
            Start Now
          </button>
        </div>
      </div>
    </div>
  );
};

export default StartExamModal;