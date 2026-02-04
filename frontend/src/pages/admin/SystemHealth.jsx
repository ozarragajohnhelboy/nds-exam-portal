import { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Server, Database, Mail, Activity, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck, Trash2, HardDrive } from 'lucide-react';

const SystemHealth = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);

  const fetchHealth = async () => {
    setLoading(true);
    setError(false);
    try {
      // Ensure this endpoint in your Express/Node backend performs a: SELECT 1 + 1;
      const res = await api.get('/admin/health-check');
      setStatus(res.data);
    } catch (err) {
      console.error("System health check failed", err);
      setError(true);
      setStatus({ database: 'OFFLINE', emailService: 'OFFLINE', uptime: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const StatusCard = ({ title, value, icon: Icon }) => {
    // Normalize status to uppercase for consistency
    const displayValue = value ? value.toUpperCase() : 'SCANNING...';
    const isOnline = displayValue === 'ONLINE' || displayValue === 'CONNECTED';

    return (
      <div className="bg-white border-t-4 border-nds-steel shadow-lg p-6 flex flex-col justify-between h-full">
        <div className="flex justify-between items-start mb-6">
          <div className="p-3 bg-nds-navy text-white">
            <Icon size={24} />
          </div>
          <div className={`flex items-center gap-1 text-[10px] font-black uppercase tracking-widest ${isOnline ? 'text-green-600' : 'text-red-500'}`}>
            {isOnline ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            {isOnline ? 'Verified' : 'Error'}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">{title}</p>
          <p className={`text-2xl font-black tracking-tighter ${isOnline ? 'text-nds-navy' : 'text-red-600'}`}>
            {displayValue}
          </p>
        </div>
      </div>
    );
  };

  const handleClearQueue = async () => {
    if (!window.confirm("CRITICAL: This will delete all pending, completed, and failed jobs in Redis. Proceed?")) return;

    setIsCleaning(true);
    try {
      await api.post('/admin/clear-queue');
      // Refresh status after cleaning
      fetchHealth();
      alert("Queue successfully purged.");
    } catch (err) {
      console.error("Failed to clear queue", err);
      alert("Error: Could not reach the Redis cleanup service.");
    } finally {
      setIsCleaning(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-10 px-6 animate-fadeIn">
      {/* Diagnostic Header */}
      <div className="mb-10 border-l-8 border-nds-navy pl-6 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-nds-navy uppercase tracking-tighter">Infrastructure Status</h1>
          <p className="text-nds-steel font-bold uppercase text-[10px] tracking-[0.3em]">Diagnostic Command & Control</p>
        </div>

        <button
          onClick={fetchHealth}
          disabled={loading}
          className="bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-200 text-nds-navy px-6 py-2 flex items-center gap-3 text-xs font-black uppercase tracking-widest shadow-md transition-all active:translate-y-px"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Run Diagnostics
        </button>
      </div>

      {/* Connection Alert if API is down */}
      {error && (
        <div className="mb-6 p-4 bg-red-100 border-l-4 border-red-600 text-red-700 flex items-center gap-3 font-bold text-sm">
          <AlertCircle size={18} />
          CRITICAL: Unable to reach Core API Node. Local results may be inaccurate.
        </div>
      )}

      {/* Main Service Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        <StatusCard title="Primary Database" value={status?.database} icon={Database} />
        <StatusCard title="SMTP Gateway" value={status?.emailService} icon={Mail} />
        <StatusCard title="Redis Queue" value={status?.redis} icon={HardDrive} />
        <StatusCard title="Core API Node" value={error ? 'OFFLINE' : 'ONLINE'} icon={Server} />
      </div>

      {/* Metrics Console */}
      <div className="bg-nds-navy text-white shadow-2xl p-8 border-b-8 border-nds-steel">
        <div className="flex items-center gap-3 mb-8 pb-4 border-b border-white/10">
          <Activity className="text-nds-steel" />
          <h3 className="text-xs font-black uppercase tracking-[0.3em]">Telemetry & Metrics</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-1">
            <p className="text-[9px] text-nds-steel uppercase font-black tracking-widest">System Uptime</p>
            <p className="text-2xl font-mono font-bold">
              {status?.uptime ? (status.uptime / 3600).toFixed(2) : '0.00'} <span className="text-xs text-nds-steel">HRS</span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] text-nds-steel uppercase font-black tracking-widest">Last Sync Time</p>
            <p className="text-2xl font-mono font-bold">
              {status?.timestamp ? new Date(status.timestamp).toLocaleTimeString() : '--:--:--'}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] text-nds-steel uppercase font-black tracking-widest">Security Protocol</p>
            <div className="flex items-center gap-2 text-green-400">
              <ShieldCheck size={20} />
              <p className="text-sm font-black uppercase tracking-tighter">Active / TLS 1.3</p>
            </div>
          </div>

          <div className="space-y-1 text-right">
            <p className="text-[9px] text-nds-steel uppercase font-black tracking-widest">System Load</p>
            <div className="w-full bg-white/10 h-2 mt-2">
              <div className="bg-nds-steel h-full w-[15%]"></div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12 p-8 border-2 border-dashed border-red-200 bg-red-50/50 flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h4 className="text-red-600 font-black uppercase text-xs tracking-widest flex items-center gap-2 mb-1">
            <AlertCircle size={14} /> Maintenance Protocol: Danger Zone
          </h4>
          <p className="text-gray-500 text-[10px] font-bold uppercase tracking-tight">
            Purge the BullMQ Redis store to resolve stuck jobs or memory leaks.
          </p>
        </div>

        <button
          onClick={handleClearQueue}
          disabled={isCleaning || error}
          className={`flex items-center gap-3 px-8 py-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all 
            ${isCleaning ? 'bg-gray-400' : 'bg-red-600 hover:bg-red-700'} text-white shadow-xl active:scale-95 disabled:opacity-50`}
        >
          {isCleaning ? <RefreshCw className="animate-spin" size={16} /> : <Trash2 size={16} />}
          {isCleaning ? 'Purging Cache...' : 'Wipe Redis Queue'}
        </button>
      </div>
    </div>
  );
};

export default SystemHealth;