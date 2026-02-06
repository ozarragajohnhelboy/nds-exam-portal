import React, { useState } from 'react';
import { X, Send, Mail, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../../api/axios';

const ForgotPasswordModal = ({ isOpen, onClose }) => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        
        if (!email) return setError('Email is required');

        setLoading(true);
        try {
            // This hits your backend reset-request endpoint
            await api.post('/auth/forgot-password', { email });
            setSubmitted(true);
        } catch (err) {
            // Even if email is not found, we often show success for security, 
            // but for internal tools, a clear error is usually preferred.
            setError(err.response?.data?.error || 'Unable to process request');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-nds-navy/90 backdrop-blur-md p-4">
            <div className="bg-white w-full max-w-sm shadow-2xl border-t-8 border-nds-steel">
                
                {/* Header */}
                <div className="flex justify-between items-center p-5 border-b border-gray-100">
                    <h2 className="text-sm font-black uppercase tracking-[0.2em] text-nds-navy">
                        Password Recovery
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-nds-navy transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-8">
                    {!submitted ? (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="text-center mb-6">
                                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-50 mb-4">
                                    <Mail className="text-nds-navy" size={24} />
                                </div>
                                <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
                                    Enter your registered email to receive a secure reset link.
                                </p>
                            </div>

                            {error && (
                                <div className="bg-red-50 border-l-4 border-red-500 p-3 text-red-700 text-[10px] font-black uppercase">
                                    {error}
                                </div>
                            )}

                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">
                                    Registered Email
                                </label>
                                <input
                                    type="email"
                                    required
                                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 text-nds-navy font-bold focus:border-nds-navy outline-none transition-all placeholder:text-gray-300"
                                    placeholder="name@nds.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-nds-navy text-white font-black uppercase tracking-[0.2em] py-4 hover:bg-nds-steel transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
                            >
                                {loading ? <Loader2 className="animate-spin" size={18} /> : (
                                    <>
                                        <Send size={16} />
                                        Reset Password
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        <div className="text-center py-6 animate-fadeIn">
                            <CheckCircle2 className="text-green-500 mx-auto mb-4" size={48} />
                            <h3 className="text-nds-navy font-black uppercase tracking-widest mb-2">Reset Link Sent</h3>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed mb-8">
                                Check your inbox for instructions. The link will expire in 60 minutes.
                            </p>
                            <button
                                onClick={onClose}
                                className="w-full border-2 border-nds-navy text-nds-navy font-black uppercase tracking-[0.2em] py-3 hover:bg-nds-navy hover:text-white transition-all"
                            >
                                Return to Login
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ForgotPasswordModal;