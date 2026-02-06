import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, LogIn, Lock, Cpu } from 'lucide-react'; // Added Cpu icon for versioning
import api from '../../api/axios';
import ForgotPasswordModal from '../../components/common/ForgotPasswordModal';

// You can pull this from package.json or an environment variable
const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0';

const Login = ({ setUser }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(location.search);

  const [showExpired, setShowExpired] = useState(query.get('reason') === 'session_expired');

  useEffect(() => {
    if (email || password) {
      setShowExpired(false);
      if (query.get('reason')) {
        navigate(location.pathname, { replace: true });
      }
    }
  }, [email, password, navigate, location.pathname]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setShowExpired(false);
    setIsLoggingIn(true);

    try {
      const res = await api.post('/auth/login', { email, password });
      localStorage.setItem('accessToken', res.data.accessToken);
      const user = res.data.user;

      if (setUser) setUser(user);

      if (!user || !user.role) {
        setError("Account configuration error. Contact HR.");
        setIsLoggingIn(false);
        return;
      }

      const role = user.role.toUpperCase();
      if (role === 'ADMIN') navigate('/admin/users');
      else if (role === 'INTERVIEWER') navigate('/interviewer/submissions');
      else if (role === 'CANDIDATE') navigate('/candidate/dashboard');
      else navigate('/');

    } catch (err) {
      setIsLoggingIn(false);
      if (err.response?.status === 401) {
        setError("Invalid credentials. Please check your email and password.");
      } else {
        setError(err.response?.data?.error || "System connection error.");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-nds-navy px-4 font-sans relative overflow-hidden">
      
      {/* 1. TOP RIGHT VERSION TAG (Subtle) */}
      <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-full">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
        <span className="text-[10px] font-mono text-nds-steel tracking-tighter uppercase">
          Build v{APP_VERSION}
        </span>
      </div>

      <div className="max-w-md w-full flex flex-col items-center">
        <div className="bg-transparent p-5 rounded shadow-2xl mb-10 transform transition-transform hover:scale-105">
          <img src="/nds-logo-white.png" alt="NDS Logo" className="h-16 w-auto" />
        </div>

        <h2 className="text-3xl font-black text-white text-center mb-1 uppercase tracking-tighter">
          Candidate Assessment
        </h2>
        <p className="text-nds-steel text-[10px] font-bold uppercase tracking-[0.3em] mb-8">
          National Data & Surveying Services
        </p>

        <div className="w-full mb-6 min-h-[50px]">
          {error ? (
            <div className="w-full p-3 bg-red-500/10 border-l-4 border-red-500 text-red-500 text-xs animate-in fade-in slide-in-from-top-1">
              <p className="font-black uppercase tracking-widest flex items-center gap-2">
                <Lock size={14} /> Access Denied
              </p>
              <p className="opacity-80">{error}</p>
            </div>
          ) : showExpired ? (
            <div className="w-full p-3 bg-yellow-500/10 border-l-4 border-yellow-500 text-yellow-500 text-xs animate-pulse">
              <p className="font-black uppercase tracking-widest flex items-center gap-2">
                <ShieldAlert size={14} /> Session Expired
              </p>
              <p className="opacity-80">Security timeout reached. Please log in again.</p>
            </div>
          ) : null}
        </div>

        <form onSubmit={handleLogin} className="w-full space-y-5">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-nds-silver uppercase tracking-widest ml-1">
              Registered Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="name@nds.com"
              disabled={isLoggingIn}
              className="w-full bg-white border-2 border-transparent focus:border-nds-steel p-3 rounded text-nds-navy font-bold outline-none transition-all shadow-inner disabled:opacity-50"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black text-nds-silver uppercase tracking-widest ml-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={isLoggingIn}
              className="w-full bg-white border-2 border-transparent focus:border-nds-steel p-3 rounded text-nds-navy font-bold outline-none transition-all shadow-inner disabled:opacity-50"
              required
            />
            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(true)}
                className="text-[9px] font-black text-nds-steel uppercase tracking-widest hover:text-white transition-colors mt-1"
              >
                Forgot Password?
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className={`w-full mt-4 bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-300 text-nds-navy py-3 rounded font-black uppercase tracking-[0.2em] shadow-[0_4px_0_rgb(100,116,139)] active:shadow-none active:translate-y-[2px] transition-all duration-150 flex items-center justify-center gap-2 ${
              isLoggingIn ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            {isLoggingIn ? (
              <span className="flex items-center gap-2">
                <div className="animate-spin h-4 w-4 border-2 border-nds-navy border-t-transparent rounded-full"></div>
                Verifying...
              </span>
            ) : (
              <>
                <LogIn size={18} />
                Login
              </>
            )}
          </button>
        </form>

        <div className="mt-10 flex flex-col items-center gap-2">
           <p className="text-[9px] text-nds-steel font-medium uppercase tracking-widest opacity-50">
            Recruitment Portal &copy; 2026 NDS Data.
          </p>
          {/* 2. FOOTER VERSION INDICATOR */}
          <div className="flex items-center gap-1 text-[8px] text-nds-steel/40 font-mono tracking-widest uppercase">
            <Cpu size={8} />
            <span>Environment: Production | Rev: {APP_VERSION}</span>
          </div>
        </div>
      </div>

      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
      />
    </div>
  );
};

export default Login;