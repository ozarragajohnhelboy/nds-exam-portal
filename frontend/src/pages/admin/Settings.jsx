import { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Save, Shield, Code, Clock, Globe, Bell, Loader2, Settings as SettingsIcon } from 'lucide-react';

const Settings = () => {
  const [settings, setSettings] = useState({
    siteName: 'NDS Recruitment Portal',
    allowPublicRegistration: false,
    defaultExamDuration: 60,
    allowedLanguages: ['javascript', 'python', 'java'],
    requireProctoring: true,
    maintenanceMode: false
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await api.get('/admin/settings');
        setSettings(res.data);
      } catch (err) {
        console.error("Failed to load settings");
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      alert("SYSTEM CONFIGURATION UPDATED");
    } catch (err) {
      alert("Error saving settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-24 gap-4">
      <Loader2 className="animate-spin text-nds-navy" size={48} />
      <span className="text-[10px] font-black uppercase tracking-[0.3em] text-nds-steel">Accessing Registry...</span>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto py-10 px-6 animate-fadeIn">
      {/* Console Header */}
      <div className="mb-10 border-l-8 border-nds-navy pl-6 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-nds-navy uppercase tracking-tighter">System Parameters</h1>
          <p className="text-nds-steel font-bold uppercase text-[10px] tracking-[0.3em]">Global Environment Configuration</p>
        </div>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className="bg-gradient-to-b from-gray-200 to-gray-400 hover:from-white hover:to-gray-200 text-nds-navy px-8 py-3 flex items-center gap-3 text-xs font-black uppercase tracking-widest shadow-md transition-all active:translate-y-px"
        >
          {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          Commit Changes
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* General Configuration */}
        <div className="bg-white border-t-4 border-nds-steel shadow-xl p-8">
          <div className="flex items-center gap-3 mb-8 pb-2 border-b border-gray-100">
            <Globe size={18} className="text-nds-navy" />
            <h3 className="text-xs font-black uppercase tracking-widest text-nds-navy">Site Identity & Defaults</h3>
          </div>
          <div className="space-y-6">
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Platform Branding</label>
              <input 
                type="text" 
                className="w-full bg-gray-50 border-2 border-gray-100 p-3 text-sm font-bold focus:border-nds-steel outline-none transition-all"
                value={settings.siteName}
                onChange={(e) => setSettings({...settings, siteName: e.target.value})}
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Standard Session Time (Minutes)</label>
              <input 
                type="number" 
                className="w-full bg-gray-50 border-2 border-gray-100 p-3 text-sm font-mono font-bold focus:border-nds-steel outline-none transition-all"
                value={settings.defaultExamDuration}
                onChange={(e) => setSettings({...settings, defaultExamDuration: e.target.value})}
              />
            </div>
          </div>
        </div>

        {/* Security Protocols */}
        <div className="bg-white border-t-4 border-nds-navy shadow-xl p-8">
          <div className="flex items-center gap-3 mb-8 pb-2 border-b border-gray-100">
            <Shield size={18} className="text-red-600" />
            <h3 className="text-xs font-black uppercase tracking-widest text-nds-navy">Security Enforcement</h3>
          </div>
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-100">
              <div>
                <p className="text-xs font-black uppercase tracking-tight text-nds-navy">Mandatory Proctoring</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-tighter">Full-screen lockdown & Tab monitoring</p>
              </div>
              <input 
                type="checkbox" 
                className="w-6 h-6 accent-nds-navy cursor-pointer"
                checked={settings.requireProctoring}
                onChange={(e) => setSettings({...settings, requireProctoring: e.target.checked})}
              />
            </div>
            <div className={`flex items-center justify-between p-4 border transition-colors ${settings.maintenanceMode ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-100'}`}>
              <div>
                <p className="text-xs font-black uppercase tracking-tight text-red-700">Maintenance Protocol</p>
                <p className="text-[10px] text-red-500 uppercase tracking-tighter">Disable public access for system work</p>
              </div>
              <input 
                type="checkbox" 
                className="w-6 h-6 accent-red-600 cursor-pointer"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({...settings, maintenanceMode: e.target.checked})}
              />
            </div>
          </div>
        </div>

        {/* Execution Engine */}
        <div className="bg-nds-navy text-white shadow-2xl p-8 border-b-8 border-nds-steel lg:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <Code size={20} className="text-nds-steel" />
            <h3 className="text-xs font-black uppercase tracking-[0.3em]">Compiler Capability Matrix</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {['javascript', 'python', 'java', 'csharp', 'cpp'].map(lang => (
              <label key={lang} className={`flex items-center justify-between p-4 border-2 transition-all cursor-pointer ${settings.allowedLanguages.includes(lang) ? 'border-nds-steel bg-white/10' : 'border-white/5 opacity-40'}`}>
                <span className="text-[10px] font-black uppercase tracking-widest font-mono">{lang}</span>
                <input 
                  type="checkbox" 
                  className="w-4 h-4 accent-nds-steel"
                  checked={settings.allowedLanguages.includes(lang)}
                  onChange={(e) => {
                    const newList = e.target.checked 
                      ? [...settings.allowedLanguages, lang]
                      : settings.allowedLanguages.filter(l => l !== lang);
                    setSettings({...settings, allowedLanguages: newList});
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;