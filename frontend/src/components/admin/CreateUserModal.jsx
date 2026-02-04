import React, { useState } from 'react';
import { X, UserPlus, Mail, Shield, User, Loader2 } from 'lucide-react';
import api from '../../api/axios';

const CreateUserModal = ({ isOpen, onClose, onUserCreated }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role: 'CANDIDATE'
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Email validation logic
    const validateEmail = (email) => {
        return String(email)
            .toLowerCase()
            .match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        // 1. Validation Checks
        if (!formData.name || !formData.email || !formData.password) {
            return setError('Please fill in all required fields.');
        }

        if (!validateEmail(formData.email)) {
            return setError('Please enter a valid email address.');
        }

        if (formData.password.length < 6) {
            return setError('Password must be at least 6 characters.');
        }

        setLoading(true);
        try {
            await api.post('/admin/users', formData);
            onUserCreated(); // Refresh the list in parent
            onClose(); // Close modal
            setFormData({ name: '', email: '', password: '', role: 'CANDIDATE' });
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create user');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white w-full max-w-md shadow-2xl border-t-4 border-nds-navy">
                
                {/* Header */}
                <div className="flex justify-between items-center p-6 border-b">
                    <div className="flex items-center gap-3">
                        <UserPlus className="text-nds-navy" size={24} />
                        <h2 className="text-xl font-black uppercase tracking-tight text-nds-navy">Create New User</h2>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="bg-red-50 border-l-4 border-red-500 p-3 text-red-700 text-xs font-bold uppercase">
                            {error}
                        </div>
                    )}

                    {/* Name Field */}
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Full Name</label>
                        <div className="relative">
                            <User className="absolute left-3 top-2.5 text-gray-400" size={18} />
                            <input
                                type="text"
                                className="w-full pl-10 pr-4 py-2 border-2 border-gray-100 bg-white focus:border-nds-steel outline-none transition-all"
                                placeholder="John Doe"
                                value={formData.name}
                                onChange={(e) => setFormData({...formData, name: e.target.value})}
                            />
                        </div>
                    </div>

                    {/* Email Field */}
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Email Address</label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-2.5 text-gray-400" size={18} />
                            <input
                                type="email"
                                className="w-full pl-10 pr-4 py-2 border-2 border-gray-100 bg-white focus:border-nds-steel outline-none transition-all"
                                placeholder="john@nds.com"
                                value={formData.email}
                                onChange={(e) => setFormData({...formData, email: e.target.value})}
                            />
                        </div>
                    </div>

                    {/* Role Selection */}
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">User Role</label>
                        <div className="relative">
                            <Shield className="absolute left-3 top-2.5 text-gray-400" size={18} />
                            <select
                                className="w-full pl-10 pr-4 py-2 border-2 border-gray-100 focus:border-nds-steel outline-none transition-all appearance-none bg-white"
                                value={formData.role}
                                onChange={(e) => setFormData({...formData, role: e.target.value})}
                            >
                                <option value="CANDIDATE">CANDIDATE</option>
                                <option value="INTERVIEWER">INTERVIEWER</option>
                                <option value="ADMIN">ADMIN</option>
                            </select>
                        </div>
                    </div>

                    {/* Password Field */}
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Password</label>
                        <input
                            type="password"
                            className="w-full px-4 py-2 border-2 border-gray-100 bg-white focus:border-nds-steel outline-none transition-all"
                            placeholder="••••••••"
                            value={formData.password}
                            onChange={(e) => setFormData({...formData, password: e.target.value})}
                        />
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-nds-navy text-white font-black uppercase tracking-widest py-3 mt-4 hover:bg-nds-steel transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {loading ? <Loader2 className="animate-spin" size={18} /> : 'Register User'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default CreateUserModal;