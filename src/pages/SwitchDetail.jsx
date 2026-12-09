import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { extractApiErrorMessage } from '../utils/ipValidation';
import { 
  Network, 
  Shield, 
  ArrowLeft, 
  MapPin, 
  Wifi, 
  Activity, 
  Clock, 
  ChevronRight,
  Download,
  Send,
  MessageSquare,
  Zap,
  FileText,
  ArrowRightLeft,
  Settings2,
  Save,
  XCircle,
  RefreshCw,
  Hash,
  Plus,
  History,
  ShieldCheck
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { useSiteStore } from '../store/siteStore';

export default function SwitchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { showNotification } = useNotificationStore();
  const [device, setDevice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [savingRemarks, setSavingRemarks] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    divisionName: '',
    block: '',
    floor: '',
    room: '',
    ipAddress: '',
    brand: '',
    model: '',
    portCount: '',
    status: 'Online'
  });

  const { allLocations, fetchAllLocations, divisions, fetchDivisions } = useSiteStore();

  const unifiedActivity = useMemo(() => {
    if (!device) return [];
    
    const logs = (device.message_history || []).map(log => ({
      ...log,
      type: 'log',
      timestamp: log.date ? new Date(`${log.date} ${log.time || '00:00'}`).getTime() : 0
    }));

    const moves = (device.relocations || []).map(move => ({
      ...move,
      type: 'move',
      remark: `Network Asset relocated from ${move.old_location} to ${move.new_location}`,
      timestamp: move.date ? new Date(`${move.date} 00:00`).getTime() : 0
    }));

    return [...logs, ...moves].sort((a, b) => b.timestamp - a.timestamp);
  }, [device]);

  useEffect(() => {
    fetchDetails();
    fetchAllLocations();
    fetchDivisions();
  }, [id]);

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/cameras/switches/${id}/`);
      setDevice(res.data);
      setFormData({
        name: res.data.name || '',
        divisionName: res.data.divisionName || '',
        block: res.data.block || '',
        floor: res.data.floor || '',
        room: res.data.room || '',
        ipAddress: res.data.ipAddress || '',
        brand: res.data.brand || '',
        model: res.data.model || '',
        portCount: res.data.portCount || '',
        status: res.data.status || 'Online'
      });
      setLoading(false);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch switch details.');
      setLoading(false);
    }
  };
  
  const handleSaveRemarks = async (remarkText) => {
    const textToSave = typeof remarkText === 'string' ? remarkText : remarks;
    if (!textToSave.trim()) return;
    try {
      setSavingRemarks(true);
      const res = await api.post(`/cameras/switches/${id}/add_remark/`, { remark: textToSave });
      setDevice({ 
        ...device, 
        message_history: [res.data, ...(device.message_history || [])] 
      });
      setRemarks('');
      showNotification('Message logged successfully');
    } catch (err) {
      console.error(err);
      showNotification('Failed to log message', 'error');
    } finally {
      setSavingRemarks(false);
    }
  };
  
  const handleStatusChange = async (newStatus) => {
    try {
      setUpdatingStatus(true);
      await api.patch(`/cameras/switches/${id}/`, { status: newStatus });
      setDevice({ ...device, status: newStatus });
      showNotification(`Switch status transitioned to ${newStatus}`);
    } catch (err) {
      console.error(err);
      showNotification('Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveRelocation = async () => {
    try {
      setIsSaving(true);
      const oldLocation = device.location;
      const oldIp = device.ipAddress;

      const payload = {
        name: formData.name,
        divisionName: formData.divisionName,
        block: formData.block,
        floor: formData.floor,
        room: formData.room,
        location: `${formData.divisionName} | ${formData.block} | ${formData.floor} | ${formData.room}`,
        ipAddress: formData.ipAddress,
        brand: formData.brand,
        model: formData.model,
        portCount: formData.portCount,
        status: formData.status
      };

      await api.patch(`/cameras/switches/${id}/`, payload);

      // Log the relocation
      let moveLog = `Network Asset Relocated/Updated. `;
      if (oldLocation !== payload.location) {
        moveLog += `Moved from ${oldLocation} to ${payload.location}. `;
      }
      if (oldIp !== formData.ipAddress) {
        moveLog += `IP changed from ${oldIp} to ${formData.ipAddress}. `;
      }

      await api.post(`/cameras/switches/${id}/add_relocation/`, {
        old_location: oldLocation,
        new_location: payload.location,
        old_ip: oldIp,
        new_ip: formData.ipAddress,
        remark: moveLog
      });

      showNotification('Switch successfully relocated and logs updated');
      setEditMode(false);
      fetchDetails();
    } catch (err) {
      console.error(err);
      showNotification(extractApiErrorMessage(err, 'Failed to relocate switch'), 'error');
    } finally {
      setIsSaving(false);
    }
  };
  
  const downloadExcel = () => {
    const filename = `SWITCH_ASSET_${device.name || 'Export'}_${new Date().toISOString().split('T')[0]}.csv`;
    
    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const details = [
      ['ASSET REPORT - NETWORK SWITCH'],
      ['Generated On', new Date().toLocaleString()],
      [''],
      ['HARDWARE SPECIFICATIONS'],
      ['Switch Name', device.name],
      ['IP Address', device.ipAddress],
      ['Status', device.status],
      ['Brand', device.brand],
      ['Model', device.model],
      ['College', device.divisionName],
      ['Block', device.block],
      ['Floor', device.floor],
      ['Room', device.room],
      ['Port Count', device.portCount],
      ['Serial Number', device.serialNumber],
      [''],
      ['COMPLETE MAINTENANCE HISTORY'],
      ['DATE', 'TIME', 'USER', 'REMARK']
    ];

    // Add all historical logs
    if (device.message_history && device.message_history.length > 0) {
      device.message_history.forEach(msg => {
        details.push([msg.date, msg.time, msg.userName, msg.remark]);
      });
    } else {
      details.push(['No maintenance entries found']);
    }

    const csvContent = "\uFEFF" + details.map(row => row.map(escapeCSV).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.removeChild(link);
    showNotification('Detailed Switch audit report generated');
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    const htmlContent = `
      <html>
        <head>
          <title>Network Switch Details - ${device.name}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
            h1 { color: #1a56db; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; }
            .section { margin-bottom: 30px; }
            .section-title { font-size: 14px; font-weight: bold; color: #6b7280; text-transform: uppercase; margin-bottom: 10px; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; }
            .grid { display: flex; flex-wrap: wrap; margin: -10px; }
            .grid-item { flex: 1 1 45%; padding: 10px; }
            .label { font-size: 11px; color: #9ca3af; text-transform: uppercase; font-weight: bold; }
            .value { font-size: 15px; font-weight: bold; color: #111827; }
            .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; text-transform: uppercase; }
            .status-online { background-color: #d1fae5; color: #047857; }
            .status-maintenance { background-color: #ffedd5; color: #c2410c; }
            .status-offline { background-color: #fee2e2; color: #b91c1c; }
          </style>
        </head>
        <body>
          <h1>Network Switch Details - ${device.name || 'N/A'}</h1>
          
          <div class="section">
            <div class="grid">
              <div class="grid-item">
                <div class="label">Status</div>
                <div class="value">
                  <span class="badge ${device.status === 'Online' ? 'status-online' : device.status === 'Maintenance' ? 'status-maintenance' : 'status-offline'}">
                    ${device.status || 'N/A'}
                  </span>
                </div>
              </div>
              <div class="grid-item">
                <div class="label">Hardware Brand & Model</div>
                <div class="value">${device.brand || 'N/A'} - ${device.model || 'N/A'}</div>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Deployment Context</div>
            <div class="grid">
              <div class="grid-item">
                <div class="label">Division</div>
                <div class="value">${device.divisionName || 'N/A'}</div>
              </div>
              <div class="grid-item">
                <div class="label">Block Assignment</div>
                <div class="value">${device.block || 'N/A'}</div>
              </div>
              <div class="grid-item">
                <div class="label">Level / Floor</div>
                <div class="value">${device.floor || 'N/A'}</div>
              </div>
              <div class="grid-item">
                <div class="label">Room / Area</div>
                <div class="value">${device.room || 'N/A'}</div>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Hardware Intelligence</div>
            <div class="grid">
              <div class="grid-item">
                <div class="label">Port Capacity</div>
                <div class="value">${device.portCount || 'N/A'}</div>
              </div>
              <div class="grid-item">
                <div class="label">Asset Number</div>
                <div class="value">${device.serialNumber || 'N/A'}</div>
              </div>
              <div class="grid-item">
                <div class="label">Static IPv4</div>
                <div class="value">${device.ipAddress || 'N/A'}</div>
              </div>
            </div>
          </div>
          
          <div style="margin-top: 50px; font-size: 12px; color: #9ca3af; text-align: center;">
            Generated from CCTV System on ${new Date().toLocaleString()}
          </div>
        </body>
      </html>
    `;
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-4">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-emerald-500/20 rounded-full"></div>
          <div className="absolute top-0 w-16 h-16 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-dim font-bold animate-pulse text-xs uppercase tracking-widest">Probing Network Asset...</p>
      </div>
    );
  }

  if (error || !device) {
    return (
      <div className="max-w-md mx-auto mt-20 glass-panel p-8 text-center border-red-500/20">
        <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-red-400">
          <Network size={32} />
        </div>
        <h3 className="text-xl font-bold text-main mb-2">Asset Offline</h3>
        <p className="text-dim text-sm mb-8 leading-relaxed">{error || 'Network Switch not found.'}</p>
        <button onClick={() => navigate('/network-switches')} className="w-full glass-button py-3 flex items-center justify-center">
          <ArrowLeft size={18} className="mr-2" /> Return to Infrastructure
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in pb-12 relative">
      {/* Formal Letterhead (Visible in PDF only) */}
      <div className="hidden print-only-header">
        <div className="letter-branding text-black">RATHINAM GLOBAL UNIVERSITY</div>
        <div className="letter-sub text-black">Asset Report</div>
        <div className="text-[10px] mt-4 font-bold text-black uppercase tracking-widest">
          Generation Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
        </div>
      </div>

      {/* Action Ribbon & Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 no-print">
        <div className="space-y-1">
          <nav className="flex items-center space-x-2 text-[10px] font-black uppercase tracking-[0.2em] text-dim">
            <button onClick={() => navigate('/dashboard')} className="hover:text-emerald-400 transition-colors">COMMAND</button>
            <ChevronRight size={10} />
            <button onClick={() => navigate('/network-switches')} className="hover:text-emerald-400 transition-colors">NETWORK</button>
            <ChevronRight size={10} />
            <span className="text-emerald-400">PORT ANALYSIS</span>
          </nav>
          <div className="flex items-center space-x-4">
             <h1 className="text-3xl font-black text-main uppercase tracking-tight">{device.name}</h1>
             <div className={`px-3 py-1 rounded-full text-[10px] font-black border flex items-center space-x-2 ${
               device.status === 'Online' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20'
             }`}>
               <div className={`w-1.5 h-1.5 rounded-full ${device.status === 'Online' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
               <span>{(device.status || 'OFFLINE').toUpperCase()}</span>
             </div>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-panel/50 border border-main p-1 rounded-xl">
            <button 
              onClick={downloadExcel}
              className="p-2.5 rounded-lg text-secondary hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"
              title="Export Excel"
            >
              <Download size={20} />
            </button>
            <button 
              onClick={handlePrint}
              className="p-2.5 rounded-lg text-secondary hover:text-blue-400 hover:bg-blue-500/10 transition-all"
              title="Export PDF"
            >
              <FileText size={20} />
            </button>
            <div className="w-px h-6 bg-white/10 mx-1"></div>
            <button 
              onClick={fetchDetails}
              className="p-2.5 rounded-lg text-secondary hover:text-main hover:bg-white/5 transition-all"
              title="Refresh Data"
            >
              <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <button 
            onClick={() => setEditMode(!editMode)} 
            className={`flex items-center space-x-3 px-6 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-xl ${
              editMode ? 'bg-amber-500 text-black border-amber-400' : 'bg-emerald-600 text-white hover:bg-emerald-500 border-emerald-400/50'
            } border-t border-white/20`}
          >
            {editMode ? <XCircle size={18} /> : <ArrowRightLeft size={18} />}
            <span>{editMode ? 'Cancel Protocol' : 'Update Registry'}</span>
          </button>
        </div>
      </div>

      {/* Top Intelligence Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <IntelligenceCard 
          icon={Wifi} 
          label="IP Address" 
          value={device.ipAddress} 
          color="emerald"
        />
        <IntelligenceCard 
          icon={Hash} 
          label="Port Density" 
          value={`${device.portCount} Active`} 
          color="blue" 
        />
        <IntelligenceCard 
          icon={Activity} 
          label="Signal Logic" 
          value={device.model || 'Standard'} 
          color="purple" 
        />
        <IntelligenceCard 
          icon={ShieldCheck} 
          label="Asset Number" 
          value={device.serialNumber || '—'} 
          color="amber" 
          mono
        />
      </div>

      {/* Main Command Center Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Section: Core Intelligence */}
        <div className="lg:col-span-2 space-y-6">
          
          {editMode ? (
            <div className="glass-panel overflow-hidden border-amber-500/30 shadow-2xl animate-slide-up">
              <div className="p-5 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Settings2 size={20} className="text-amber-400" />
                  <div>
                    <h3 className="text-sm font-black text-main uppercase tracking-widest">Protocol Override</h3>
                    <p className="text-[9px] text-amber-400/60 uppercase font-bold tracking-widest">Relocation & Registry Update</p>
                  </div>
                </div>
              </div>
              <div className="p-8 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-dim uppercase tracking-widest mb-2">Target Division</label>
                      <select 
                        value={formData.divisionName} 
                        onChange={(e) => setFormData({...formData, divisionName: e.target.value})}
                        className="glass-input w-full p-3 text-sm"
                      >
                        <option value="">Select Division</option>
                        {divisions && Array.from(new Set(divisions.map(d => d.name))).filter(Boolean).map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-dim uppercase tracking-widest mb-2">Block Designation</label>
                      <select 
                        value={formData.block} 
                        onChange={(e) => setFormData({...formData, block: e.target.value})}
                        className="glass-input w-full p-3 text-sm"
                      >
                        <option value="">Select Block</option>
                        {Array.from(new Set(allLocations.filter(l => l.divisionName === formData.divisionName).map(l => l.block))).map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-dim uppercase tracking-widest mb-2">Floor</label>
                        <select 
                          value={formData.floor} 
                          onChange={(e) => setFormData({...formData, floor: e.target.value})}
                          className="glass-input w-full p-3 text-sm"
                        >
                          <option value="">Select Floor</option>
                          {Array.from(new Set(allLocations.filter(l => l.block === formData.block).map(l => l.floor))).map(f => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-dim uppercase tracking-widest mb-2">Room / Area</label>
                        <select 
                          value={formData.room} 
                          onChange={(e) => setFormData({...formData, room: e.target.value})}
                          className="glass-input w-full p-3 text-sm"
                        >
                          <option value="">Select Room</option>
                          {Array.from(new Set(allLocations.filter(l => l.floor === formData.floor).map(l => l.room))).map(r => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-dim uppercase tracking-widest mb-2">Operational Status</label>
                      <select 
                        value={formData.status} 
                        onChange={(e) => setFormData({...formData, status: e.target.value})}
                        className="glass-input w-full p-3 text-sm"
                      >
                        <option value="Online">Online</option>
                        <option value="Offline">Offline</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={handleSaveRelocation}
                  disabled={isSaving}
                  className="w-full py-4 bg-amber-500 hover:bg-amber-400 text-black rounded-2xl font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center space-x-3 transition-all shadow-2xl"
                >
                  {isSaving ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18} />}
                  <span>{isSaving ? 'Synchronizing Registry...' : 'Confirm Protocol Update'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="glass-panel overflow-hidden border-white/10 shadow-2xl bg-card/30">
              <div className="p-5 bg-panel border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20">
                    <Zap size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-main uppercase tracking-widest">Network Intelligence Registry</h3>
                    <p className="text-[9px] text-dim uppercase tracking-[0.3em] font-bold">Deep Hardware & Topology Signature</p>
                  </div>
                </div>
              </div>
              
              <div className="p-8 space-y-12">
                <section>
                  <div className="flex items-center space-x-4 mb-6">
                    <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.3em] whitespace-nowrap">Hardware Identity</p>
                    <div className="h-px bg-emerald-500/10 flex-1"></div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <DetailRow label="Asset Designation" value={device.name} />
                    <DetailRow label="Switch Brand" value={device.brand} />
                    <DetailRow label="Model Name" value={device.model} />
                    <DetailRow label="Port Capacity" value={device.portCount} />
                    <DetailRow label="Asset Number" value={device.serialNumber} mono />
                  </div>
                </section>

                <section>
                  <div className="flex items-center space-x-4 mb-6">
                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em] whitespace-nowrap">Deployment Context</p>
                    <div className="h-px bg-blue-500/10 flex-1"></div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <DetailRow label="Division" value={device.divisionName} />
                    <DetailRow label="Block Assignment" value={device.block} />
                    <DetailRow label="Level / Floor" value={device.floor} />
                    <DetailRow label="Room / Area" value={device.room} />
                    <DetailRow label="Static IPv4" value={device.ipAddress} mono />
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>

        {/* Right Section: Administrative Hub */}
        <div className="space-y-6">
          
          {/* Quick Command Box */}
          <div className="glass-panel overflow-hidden border-white/10 shadow-xl flex flex-col bg-panel/30">
            <div className="p-4 bg-white/5 border-b border-white/10 flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Send size={18} />
              </div>
              <h3 className="text-sm font-bold text-main tracking-wide uppercase">Registry Entry</h3>
            </div>
            <div className="p-5 space-y-4">
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Log activity or maintenance..."
                className="glass-input w-full p-4 text-sm text-dim resize-none rounded-xl min-h-[100px] border-white/5 focus:border-emerald-500/30 transition-all"
              />
              <button 
                onClick={handleSaveRemarks}
                disabled={savingRemarks || !remarks.trim()}
                className="w-full py-3 bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 rounded-xl hover:bg-emerald-600 hover:text-white transition-all disabled:opacity-30 flex items-center justify-center space-x-2 font-bold text-xs uppercase tracking-widest"
              >
                {savingRemarks ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                <span>{savingRemarks ? 'Logging...' : 'Append to History'}</span>
              </button>
            </div>
          </div>

          {/* Quick Status Transition */}
          <div className="glass-panel overflow-hidden border-white/10 shadow-xl bg-panel/30">
            <div className="p-4 bg-white/5 border-b border-white/10 flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400">
                <Zap size={18} />
              </div>
              <h3 className="text-sm font-bold text-main tracking-wide uppercase">Status Transition</h3>
            </div>
            <div className="p-5 grid grid-cols-2 gap-2">
              {['Online', 'Offline', 'Maintenance', 'Scrap'].map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  disabled={updatingStatus || device.status === s}
                  className={`py-2 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all border ${
                    device.status === s 
                      ? 'bg-amber-500 text-black border-amber-500 shadow-lg' 
                      : 'bg-white/5 text-dim border-white/5 hover:border-amber-500/30 hover:text-amber-400'
                  } disabled:opacity-50`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Activity Timeline Hub */}
          <div className="glass-panel overflow-hidden border-emerald-500/20 shadow-xl flex flex-col bg-emerald-500/5">
            <div className="p-5 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center justify-between">
               <div className="flex items-center space-x-3 text-emerald-400 font-black text-[10px] uppercase tracking-widest">
                  <History size={16} />
                  <span>Network Timeline</span>
               </div>
            </div>
            <div className="p-5 space-y-6">
               {unifiedActivity.length > 0 ? (
                 <div className="space-y-6 relative">
                   <div className="absolute top-2 bottom-2 left-[11px] w-px bg-emerald-500/20"></div>
                   {unifiedActivity.slice(0, 3).map((log, i) => (
                     <div key={i} className="flex items-start space-x-4 relative group/item">
                        <div className={`w-6 h-6 rounded-full bg-panel border-2 ${
                          log.type === 'move' ? 'border-amber-500' : 'border-emerald-500'
                        } flex-shrink-0 z-10 flex items-center justify-center shadow-lg transition-transform group-hover/item:scale-110`}>
                           {log.type === 'move' ? <MapPin size={10} className="text-amber-500" /> : <MessageSquare size={10} className="text-emerald-500" />}
                        </div>
                        <div className="flex-1 space-y-1">
                           <div className="flex justify-between items-start">
                              <div className="flex items-center space-x-2">
                                <p className="text-[10px] font-black text-main uppercase">{log.userName || 'System'}</p>
                                {log.type === 'move' && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 text-[8px] font-black uppercase tracking-tighter">Relocation</span>
                                )}
                              </div>
                              <p className="text-[9px] text-dim font-bold">{log.date}</p>
                           </div>
                           <p className="text-xs text-dim leading-relaxed">{log.remark}</p>
                        </div>
                     </div>
                   ))}
                 </div>
               ) : (
                 <div className="text-center py-8">
                    <Activity size={32} className="mx-auto text-dim/20 mb-3" />
                    <p className="text-xs text-dim font-medium uppercase tracking-widest">No Recent Logs</p>
                 </div>
               )}
               
               {unifiedActivity.length > 0 && (
                 <button 
                   onClick={() => navigate(`/devices/history/switch/${id}`)}
                   className="w-full py-3.5 mt-4 rounded-xl bg-white/5 border border-white/10 text-dim hover:text-white transition-all text-[10px] font-black uppercase tracking-[0.2em] flex items-center justify-center space-x-2"
                 >
                   <span>View Full Audit Hub</span>
                   <ChevronRight size={14} />
                 </button>
               )}
            </div>
          </div>

          {/* Quick Actions Card */}
          <div className="glass-panel p-5 border-white/5 bg-white/[0.02] space-y-4">
             <h4 className="text-[10px] font-black text-dim uppercase tracking-[0.2em] mb-2">Shortcuts</h4>
             <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => navigate('/network-switches')}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center space-y-2 hover:bg-white/10 transition-all"
                >
                   <ArrowLeft size={16} className="text-dim" />
                   <span className="text-[9px] font-bold text-dim uppercase">Back</span>
                </button>
                <button 
                  onClick={handlePrint}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center space-y-2 hover:bg-white/10 transition-all"
                >
                   <FileText size={16} className="text-emerald-400" />
                   <span className="text-[9px] font-bold text-dim uppercase">Report</span>
                </button>
             </div>
          </div>
        </div>
      </div>


      <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              @page { size: A4; margin: 25mm; }
              body { 
                background: white !important; 
                color: black !important; 
                -webkit-print-color-adjust: exact !important; 
                print-color-adjust: exact !important;
                font-family: 'Inter', -apple-system, sans-serif !important;
                line-height: 1.6 !important;
              }
              
              .print-only-header {
                display: block !important;
                border-bottom: 2px solid #000 !important;
                padding-bottom: 20px !important;
                margin-bottom: 40px !important;
                text-align: right;
              }
              .letter-branding {
                font-family: 'Space Grotesk', sans-serif !important;
                font-size: 24px !important;
                font-weight: 900 !important;
                letter-spacing: -1px !important;
                text-transform: uppercase !important;
              }
              .letter-sub {
                font-size: 10px !important;
                font-weight: 700 !important;
                letter-spacing: 2px !important;
                opacity: 0.6;
              }

              .no-print, button, select, input, textarea, nav, .hero-actions, .quick-nav, .danger-zone, .breadcrumb { 
                display: none !important; 
              }
              
              .max-w-7xl { max-width: 100% !important; margin: 0 !important; padding: 0 !important; }
              
              .glass-panel { 
                border: none !important;
                background: white !important; 
                box-shadow: none !important; 
                color: black !important; 
                margin-bottom: 40px !important; 
                padding: 0 !important; 
                border-radius: 0 !important;
                page-break-inside: avoid;
              }
              
              .glass-panel > div:first-child {
                border-bottom: 1px solid #000 !important;
                padding: 10px 0 !important;
                margin-bottom: 20px !important;
                text-align: left;
              }
              
              .p-8 { padding: 0 !important; }
              .text-main, .text-dim, .text-emerald-500, .text-secondary { color: #000 !important; }
              .border-emerald-500\\/10 { border-color: #000 !important; margin-top: 30px !important; margin-bottom: 15px !important; }
              
              .space-y-4 > * + * { margin-top: 12px !important; }
              .text-dim { font-size: 11px !important; text-transform: uppercase !important; font-weight: 700 !important; opacity: 0.8; }
              .font-bold { font-weight: 700 !important; font-size: 13px !important; }
              .font-mono { font-family: 'SFMono-Regular', Consolas, monospace !important; font-size: 12px !important; }
              
              .print-only-footer {
                display: block !important;
                position: fixed;
                bottom: 20mm;
                left: 25mm;
                right: 25mm;
                border-top: 1px solid #ddd;
                padding-top: 10px;
                font-size: 9px;
                color: #666;
                text-align: center;
              }
            }
          `}} />

      {/* Official Footer (Visible in PDF only) */}
      <div className="hidden print-only-footer">
        <p>© 2026 RATHINAM GLOBAL UNIVERSITY</p>
        <p className="mt-1">This is a system-generated document. Unauthorized alteration is prohibited.</p>
      </div>
    </div>
  );

}

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="bg-panel/40 border border-white/5 p-4 rounded-2xl hover:bg-panel/60 transition-all group">
      <p className="text-[10px] font-black text-dim uppercase tracking-widest mb-1.5 group-hover:text-dim/80">{label}</p>
      <p className={`text-sm font-bold ${mono ? 'font-mono text-emerald-300' : 'text-main'} truncate`}>{value || '—'}</p>
    </div>
  );
}

function IntelligenceCard({ icon: Icon, label, value, color = "blue", mono = false, action = null }) {
  const colorMap = {
    blue: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    purple: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    rose: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  };

  return (
    <div 
      onClick={action}
      className={`glass-panel p-5 border-l-4 ${color === 'blue' ? 'border-blue-500' : color === 'emerald' ? 'border-emerald-500' : color === 'amber' ? 'border-amber-500' : color === 'rose' ? 'border-rose-500' : 'border-purple-500'} bg-card border-main shadow-lg hover:translate-y-[-4px] transition-all ${action ? 'cursor-pointer hover:bg-panel' : ''}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2 rounded-lg ${colorMap[color]}`}>
          <Icon size={16} />
        </div>
        <span className="text-[9px] font-black text-dim uppercase tracking-widest">{label}</span>
      </div>
      <p className={`text-lg font-black tracking-tight text-main ${mono ? 'font-mono' : ''} truncate`}>
        {value || '—'}
      </p>
    </div>
  );
}
