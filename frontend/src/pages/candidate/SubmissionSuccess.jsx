import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CheckCircle, ArrowLeft, Mail, Clock, ShieldCheck, FileCheck, Printer } from 'lucide-react';

const SubmissionSuccess = () => {
  const navigate = useNavigate();
  const [submissionId] = useState(() => Math.random().toString(36).substr(2, 9).toUpperCase());

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 font-sans">
      <div className="max-w-2xl w-full">
        
        {/* Success Header Area */}
        <div className="text-center mb-10">
          <div className="flex justify-center mb-6">
            <div className="bg-nds-navy text-white p-5 shadow-xl">
              <FileCheck size={48} />
            </div>
          </div>
          <h1 className="text-4xl font-black text-nds-navy uppercase tracking-tighter mb-2">
            Submission Successful
          </h1>
          <p className="text-nds-steel font-bold uppercase text-[10px] tracking-[0.4em]">
            Data Integrity Verified & Encrypted
          </p>
        </div>

        {/* Status Receipt Card */}
        <div className="bg-white border-t-8 border-nds-navy shadow-2xl p-8 mb-8">
          <div className="flex justify-between items-start mb-10 border-b border-gray-100 pb-6">
            <div>
              <h2 className="text-xs font-black text-nds-navy uppercase tracking-widest mb-1 flex items-center gap-2">
                <ShieldCheck size={16} className="text-nds-steel" />
                Assessment Completion Confirmation
              </h2>
              <p className="text-sm text-gray-500 font-medium">Your assessment has been officially logged into the NDS recruitment registry.</p>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block">Reference ID</span>
              <span className="text-sm font-mono font-bold text-nds-navy">NDS-{submissionId}</span>
            </div>
          </div>
            <div className="flex gap-4">
              <div className="bg-gray-100 p-3 h-fit text-nds-navy">
                <Clock size={20} />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-tight text-nds-navy mb-1">NEXT STEP...</p>
                <p className="text-[11px] text-gray-500 leading-relaxed font-medium">The NDS recruitment review board will audit your assessment answers. Typical processing time: 3-5 business days.</p>
              </div>
            </div>
          </div>
        {/* Operations Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-gray-200 pb-8 mb-8">
          <Link 
            to="/candidate/dashboard" 
            className="w-full sm:w-auto bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-200 text-nds-navy px-10 py-3 text-xs font-black uppercase tracking-[0.2em] shadow-md transition-all active:translate-y-px flex items-center justify-center gap-2"
          >
            <ArrowLeft size={16} />
            Exit Session
          </Link>
        </div>

        <div className="text-center">
          <p className="text-[9px] text-gray-400 font-bold uppercase tracking-[0.2em]">
            System Timestamp: {new Date().toISOString()} | Secure Node: {window.location.hostname}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SubmissionSuccess;