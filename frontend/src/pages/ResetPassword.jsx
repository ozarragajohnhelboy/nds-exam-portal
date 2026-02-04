import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import api from '../api/axios';

const ResetPassword = () => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [status, setStatus] = useState('idle'); // idle, loading, success, error
    const [message, setMessage] = useState('');

    const query = new URLSearchParams(useLocation().search);
    const token = query.get('token');
    const navigate = useNavigate();

    const handleReset = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            setStatus('error');
            return setMessage("Passwords do not match.");
        }
        if (password.length < 8) {
            setStatus('error');
            return setMessage("Password must be at least 8 characters.");
        }

        setStatus('loading');
        try {
            await api.post('/auth/reset-password', { token, password });
            setStatus('success');
            // Auto-redirect after 3 seconds
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            setStatus('error');
            setMessage(err.response?.data?.error || "Invalid or expired token.");
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-nds-navy px-4 font-sans">
            <div className="max-w-md w-full flex flex-col items-center">
                
                <div className="mb-8 p-4 border-2 border-nds-steel rounded-full">
                    <ShieldCheck className="text-white" size={40} />
                </div>

                <h2 className="text-2xl font-black text-white text-center mb-1 uppercase tracking-tighter">
                    Update Credentials
                </h2>
                <p className="text-nds-steel text-[10px] font-bold uppercase tracking-[0.3em] mb-10 text-center">
                    Security Protocol: Token Authorized
                </p>

                {status === 'success' ? (
                    <div className="w-full bg-green-500/10 border-l-4 border-green-500 p-6 text-center animate-fadeIn">
                        <p className="text-green-500 font-black uppercase tracking-widest text-xs mb-2">Protocol Complete</p>
                        <p className="text-white text-sm opacity-80">Your password has been updated. Redirecting to login...</p>
                    </div>
                ) : (
                    <form onSubmit={handleReset} className="w-full space-y-6">
                        {status === 'error' && (
                            <div className="p-3 bg-red-500/10 border-l-4 border-red-500 text-red-500 text-xs flex items-center gap-3">
                                <AlertCircle size={16} />
                                <span className="font-bold uppercase tracking-tight">{message}</span>
                            </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-nds-silver uppercase tracking-widest ml-1">New Secret</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                                <input 
                                    type="password" 
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-white pl-10 pr-4 py-3 rounded text-nds-navy font-bold focus:ring-2 focus:ring-nds-steel outline-none transition-all"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-nds-silver uppercase tracking-widest ml-1">Verify Secret</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                                <input 
                                    type="password" 
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full bg-white pl-10 pr-4 py-3 rounded text-nds-navy font-bold focus:ring-2 focus:ring-nds-steel outline-none transition-all"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        <button 
                            type="submit" 
                            disabled={status === 'loading'}
                            className="w-full bg-white text-nds-navy py-4 rounded font-black uppercase tracking-[0.2em] hover:bg-nds-steel hover:text-white transition-all flex items-center justify-center gap-2"
                        >
                            {status === 'loading' ? <Loader2 className="animate-spin" /> : 'Override Password'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ResetPassword;