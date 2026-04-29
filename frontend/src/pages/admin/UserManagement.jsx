import { useState, useEffect } from 'react';
import { Users, UserPlus, ShieldAlert, Trash2, Loader2 } from 'lucide-react';
import api from '../../api/axios';
import CreateUserModal from '../../components/admin/CreateUserModal';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isFixingData, setIsFixingData] = useState(false);
  const [fixResult, setFixResult] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data);
    } catch (err) {
      console.error("Failed to fetch users", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSoftDelete = async (id) => {
    if (window.confirm("CONFIRM DEACTIVATION: This user will lose system access immediately.")) {
      try {
        await api.delete(`/admin/users/${id}`);
        fetchUsers();
      } catch (err) {
        alert("Failed to deactivate user.");
      }
    }
  };

  const handleRunLegacyFixes = async () => {
    if (!window.confirm("Run legacy data fixes now? This will recompute old scores and decode escaped HTML in questions.")) {
      return;
    }

    setIsFixingData(true);
    setFixResult('');
    try {
      const res = await api.post('/admin/maintenance/run-data-fixes');
      const payload = res.data;
      setFixResult(
        `Done: HTML updated ${payload?.html?.updated || 0}, submissions scanned ${payload?.scores?.submissionsScanned || 0}.`
      );
    } catch (err) {
      setFixResult(err.response?.data?.error || 'Failed to run data fixes.');
    } finally {
      setIsFixingData(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <div className="max-w-6xl mx-auto py-10 px-6 animate-fadeIn">
      {/* Page Header */}
      <div className="mb-10 border-l-8 border-nds-navy pl-6 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-nds-navy uppercase tracking-tighter">User Management</h1>
          <p className="text-nds-steel font-bold uppercase text-[10px] tracking-[0.3em]">Authorized Administrator Access Only</p>
          {fixResult && (
            <p className="text-xs font-bold text-indigo-700 mt-2">{fixResult}</p>
          )}
        </div>
        
        <div className="flex gap-8 items-center">
          <div className="text-right hidden md:block border-r border-gray-200 pr-8">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Active Users</span>
            <p className="text-2xl font-black text-nds-navy leading-none">{users.filter(u => !u.deletedAt).length}</p>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={handleRunLegacyFixes}
              disabled={isFixingData}
              className="group flex items-center gap-3 bg-amber-600 text-white px-4 py-4 font-black uppercase text-[10px] tracking-[0.15em] shadow-lg hover:bg-amber-700 transition-all disabled:opacity-60"
            >
              {isFixingData ? <Loader2 size={16} className="animate-spin" /> : <ShieldAlert size={16} />}
              {isFixingData ? 'Running Fixes...' : 'Run Legacy Data Fixes'}
            </button>

            <button 
              onClick={() => setIsModalOpen(true)}
              className="group flex items-center gap-3 bg-nds-navy text-white px-6 py-4 font-black uppercase text-xs tracking-[0.2em] shadow-lg hover:bg-nds-steel transition-all active:scale-95"
            >
              <UserPlus size={18} className="group-hover:rotate-12 transition-transform" />
              Add New User
            </button>
          </div>
        </div>
      </div>

      {/* User Table (Industrial Grid) */}
      <div className="bg-white shadow-2xl overflow-hidden border border-gray-100 relative">
        {loading && (
          <div className="absolute inset-0 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-center">
            <Loader2 className="animate-spin text-nds-navy" size={40} />
          </div>
        )}
        
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-nds-navy text-white uppercase text-[10px] tracking-[0.2em] font-black">
              <th className="px-6 py-5">General Information</th>
              <th className="px-6 py-5 text-center">Security Role</th>
              <th className="px-6 py-5 text-center">System Status</th>
              <th className="px-6 py-5 text-right">Admin Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 font-sans">
            {users.length > 0 ? (
              users.map(u => (
                <tr key={u.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-nds-navy uppercase tracking-tight">{u.name || 'No Name Set'}</span>
                      <span className="text-xs font-medium text-gray-500">{u.email}</span>
                      <span className="text-[9px] text-gray-300 uppercase font-bold mt-1">UID: {String(u.id).padStart(5, '0')}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-block text-[9px] font-black px-4 py-1.5 tracking-widest border-2 ${
                      u.role === 'ADMIN' 
                        ? 'border-nds-navy bg-nds-navy text-white' 
                        : 'border-gray-200 text-nds-steel'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {u.deleted_at ? (
                      <span className="flex items-center justify-center gap-1 text-[10px] font-black text-red-500 uppercase italic">
                        <ShieldAlert size={12} /> Deactivated
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-green-600 uppercase flex items-center justify-center gap-1">
                        <span className="h-2 w-2 bg-green-600 rounded-full animate-pulse" /> Active
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {!u.deleted_at && u.role !== 'ADMIN' && (
                      <button 
                        onClick={() => handleSoftDelete(u.id)} 
                        className="p-2 text-gray-300 hover:text-red-600 hover:bg-red-50 transition-all rounded"
                        title="Revoke Access"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="px-6 py-20 text-center text-gray-400 font-bold uppercase tracking-widest text-xs">
                  No personnel records found in database
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Integration */}
      <CreateUserModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onUserCreated={fetchUsers} 
      />
    </div>
  );
};

export default UserManagement;