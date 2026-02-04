import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, LogIn, Lock } from 'lucide-react';
import api from '../api/axios';
import ForgotPasswordModal from '../components/ForgotPasswordModal';

const Login = ({ setUser }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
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
  }, [email, password]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setShowExpired(false);

    try {
      const res = await api.post('/auth/login', { email, password });
      localStorage.setItem('accessToken', res.data.accessToken);
      const user = res.data.user;

      if (setUser) setUser(user);

      if (!user || !user.role) {
        setError("Account configuration error. Contact HR.");
        return;
      }

      const role = user.role.toUpperCase();
      if (role === 'ADMIN') navigate('/admin/users');
      else if (role === 'INTERVIEWER') navigate('/interviewer/questions');
      else if (role === 'CANDIDATE') navigate('/candidate/dashboard');
      else navigate('/');

    } catch (err) {
      if (err.response?.status === 401) {
        setError("Invalid credentials. Please check your email and password.");
      } else {
        setError(err.response?.data?.error || "System connection error.");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-nds-navy px-4 font-sans">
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

        {/* ERROR HANDLING SECTION */}
        <div className="w-full mb-6 min-h-[50px]">
          {error ? (
            <div className="w-full p-3 bg-red-500/10 border-l-4 border-red-500 text-red-500 text-xs">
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
              className="w-full bg-white border-2 border-transparent focus:border-nds-steel p-3 rounded text-nds-navy font-bold outline-none transition-all shadow-inner"
              required
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between items-center px-1">
              <label className="text-[10px] font-black text-nds-silver uppercase tracking-widest">
                Password
              </label>
            </div>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-white border-2 border-transparent focus:border-nds-steel p-3 rounded text-nds-navy font-bold outline-none transition-all shadow-inner"
              required
            />
            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(true)}
                className="align-self:flex-end text-[9px] font-black text-nds-steel uppercase tracking-widest hover:text-white transition-colors"
              >
                Forgot Password?
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full mt-4 bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-300 text-nds-navy py-3 rounded font-black uppercase tracking-[0.2em] shadow-[0_4px_0_rgb(100,116,139)] active:shadow-none active:translate-y-[2px] transition-all duration-150 flex items-center justify-center gap-2"
          >
            <LogIn size={18} />
            Login
          </button>
        </form>

        <p className="mt-10 text-[9px] text-nds-steel font-medium uppercase tracking-widest opacity-50">
          Recruitment Portal &copy; 2026 NDS Data.
        </p>
      </div>

      {/* MODAL COMPONENT */}
      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
      />
    </div>
  );
};

export default Login;