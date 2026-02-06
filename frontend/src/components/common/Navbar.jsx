import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Database, LogOut, Code2, ClipboardCheck } from 'lucide-react';
import api from '../../api/axios';

const Navbar = ({ user, setUser }) => {
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (err) {
            console.error("Logout error", err);
        } finally {
            localStorage.removeItem('accessToken');
            setUser(null);
            navigate('/login');
        }
    };

    // Updated helper to match the Steel/Navy theme
    const isActive = (path) =>
        location.pathname === path
            ? 'text-nds-navy border-b-2 border-nds-navy'
            : 'text-gray-500 hover:text-nds-steel hover:bg-gray-50';

    if (!user) return null;

    return (
        <nav className="bg-white border-b-4 border-nds-steel shadow-md sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-6">
                <div className="flex justify-between h-20">

                    {/* Left Side: Logo & Brand */}
                    <div className="flex items-center gap-10">
                        <Link to="/" className="flex items-center gap-4">
                            <img
                                src="/nds-logo-blue.png"
                                alt="National Data & Surveying Services"
                                className="h-12 w-auto"
                            />
                            <div className="h-10 w-px bg-gray-200 hidden sm:block" />
                        </Link>

                        {/* Navigation Links */}
                        <div className="hidden lg:flex items-center gap-1">
                            {user.role === 'ADMIN' && (
                                <>
                                    <Link to="/admin/users" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/admin/users')}`}>
                                        <Users size={16} /> Users
                                    </Link>
                                    <Link to="/admin/health-check" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/admin/health-check')}`}>
                                        <Database size={16} /> System Health
                                    </Link>
                                    <Link to="/admin/settings" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/admin/settings')}`}>
                                        <Database size={16} /> Settings
                                    </Link>
                                </>
                            )}

                            {user.role === 'INTERVIEWER' && (
                                <>
                                    <Link to="/interviewer/submissions" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/interviewer/submissions')}`}>
                                        <Database size={16} /> Assessments
                                    </Link>
                                    <Link to="/interviewer/evaluations" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/interviewer/evaluations')}`}>
                                        <ClipboardCheck size={16} /> Evaluations
                                    </Link>
                                </>
                            )}

                            {user.role === 'CANDIDATE' && (
                                <Link to="/candidate/dashboard" className={`flex items-center gap-2 px-4 py-7 text-xs font-black uppercase tracking-widest transition-all ${isActive('/candidate/dashboard')}`}>
                                    <LayoutDashboard size={16} /> My Exams
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Right Side: User Profile & Logout */}
                    <div className="flex items-center gap-4">
                        <div className="hidden sm:flex flex-col items-end border-r border-gray-200 pr-4">
                            <span className="text-xs font-black text-nds-navy uppercase tracking-tighter">
                                {user.name || 'User'}
                            </span>
                            <span className="text-[9px] uppercase tracking-[0.15em] text-nds-steel font-bold">
                                {user.role}
                            </span>
                        </div>

                        <button
                            onClick={handleLogout}
                            className="group flex items-center gap-2 border-2 border-nds-navy px-5 py-2 rounded-none transition-all duration-300 hover:bg-nds-navy hover:text-white"
                        >
                            <LogOut size={16} className="text-nds-navy group-hover:text-white transition-colors" />
                            <span className="text-xs font-black uppercase tracking-widest text-nds-navy group-hover:text-white transition-colors">
                                Sign Out
                            </span>
                        </button>
                    </div>

                </div>
            </div>
        </nav>
    );
};

export default Navbar;