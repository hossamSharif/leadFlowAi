'use client';

import { useState, useEffect, useCallback, useRef, ChangeEvent } from 'react';

// ===========================
// TYPES
// ===========================
interface Lead {
  id: number;
  job_id: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  rating: number | null;
  review_count: number | null;
  category: string;
  outreach_status: 'pending' | 'sent' | 'skipped' | 'nowa';
  has_whatsapp: boolean | null;
  message_sent_at: string | null;
}

interface Job {
  id: string;
  query: string;
  location: string;
  status: string;
  total_results: number;
  created_at: string;
}

interface Stats {
  total: number;
  sent: number;
  pending: number;
  skipped: number;
  nowa: number;
}

interface SendProgress {
  status: 'idle' | 'running' | 'paused' | 'completed' | 'stopped' | 'failed';
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  currentLeadName: string;
  eta: string;
  error?: string;
}

interface WAStatus {
  connected: boolean;
  connectionState: 'disconnected' | 'connecting' | 'qr_needed' | 'connected';
  qrCode?: string;
}

type SenderMode = 'manual' | 'auto';

// ===========================
// DEFAULT TEMPLATE
// ===========================
const DEFAULT_TEMPLATE = `مرحبا {name} 👋

أنا [اسمك] من [شركتك]. شفت نشاطكم {business} وحبيت أتواصل معكم.

عندنا خدمات ممكن تساعدكم في تطوير أعمالكم.

هل تحب نحدد موعد نتكلم فيه؟

شكراً لك 🙏`;

// ===========================
// MAIN PAGE
// ===========================
export default function OutreachPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, sent: 0, pending: 0, skipped: 0, nowa: 0 });
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [messageTemplate, setMessageTemplate] = useState('');
  const [dailyCount, setDailyCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [sendingLeadId, setSendingLeadId] = useState<number | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  // New state for WhatsApp auto-send
  const [sendMode, setSendMode] = useState<SenderMode>('manual');
  const [waStatus, setWaStatus] = useState<WAStatus>({
    connected: false,
    connectionState: 'disconnected',
  });
  const [bulkSending, setBulkSending] = useState(false);
  const [sendProgress, setSendProgress] = useState<SendProgress | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);

  // Image attachment state
  const [attachedImage, setAttachedImage] = useState<{ id: string; preview: string } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const progressPollRef = useRef<NodeJS.Timeout | null>(null);
  const waStatusPollRef = useRef<NodeJS.Timeout | null>(null);

  // Load template from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('outreach_message_template');
    setMessageTemplate(saved || DEFAULT_TEMPLATE);
    // Fetch daily count from server
    fetch('/api/outreach/daily-count')
      .then((r) => r.json())
      .then((data) => setDailyCount(data.count || 0))
      .catch(() => {});
  }, []);

  // Save template to localStorage on change
  const updateTemplate = (value: string) => {
    setMessageTemplate(value);
    localStorage.setItem('outreach_message_template', value);
  };

  // Fetch completed jobs
  useEffect(() => {
    fetch('/api/jobs')
      .then((r) => r.json())
      .then((data) => {
        const completed = (data.jobs || []).filter((j: Job) => j.status === 'completed');
        setJobs(completed);
      })
      .catch(() => {});
  }, []);

  // Fetch leads when job selected
  const fetchLeads = useCallback(async (jobId: string) => {
    if (!jobId) return;
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ job_id: jobId });
      if (filterStatus !== 'all') params.set('status', filterStatus);
      if (searchTerm) params.set('search', searchTerm);

      const res = await fetch(`/api/leads?${params}`);
      const data = await res.json();
      setLeads(data.leads || []);
    } catch {
    } finally {
      setIsLoading(false);
    }
  }, [filterStatus, searchTerm]);

  // Fetch stats
  const fetchStats = useCallback(async (jobId: string) => {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/outreach/stats?job_id=${jobId}`);
      const data = await res.json();
      setStats(data);
    } catch {}
  }, []);

  // Refetch when job/filter/search changes
  useEffect(() => {
    if (selectedJobId) {
      fetchLeads(selectedJobId);
      fetchStats(selectedJobId);
    }
  }, [selectedJobId, filterStatus, searchTerm, fetchLeads, fetchStats]);

  // Update lead status
  const updateStatus = async (leadId: number, status: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.lead) {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...data.lead } : l)));
        fetchStats(selectedJobId);
      }
    } catch {}
  };

  // Delete a lead permanently
  const deleteLead = async (leadId: number) => {
    if (!window.confirm('Are you sure you want to permanently delete this lead?')) return;
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) => prev.filter((l) => l.id !== leadId));
        fetchStats(selectedJobId);
      }
    } catch {}
  };

  // Send WhatsApp message (manual or auto)
  const sendMessage = async (lead: Lead) => {
    setSendError(null);

    if (sendMode === 'auto') {
      // Check connection first
      if (!waStatus.connected) {
        setSendError('WhatsApp is disconnected. Click Connect first.');
        return;
      }

      setSendingLeadId(lead.id);
      try {
        const res = await fetch('/api/outreach/send-single', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadId: lead.id, message: messageTemplate, mode: 'auto', imageId: attachedImage?.id }),
        });
        const data = await res.json();
        if (data.success) {
          setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, outreach_status: 'sent' } : l)));
          fetchStats(selectedJobId);
          refreshDailyCount();
        } else {
          setSendError(data.error || 'Failed to send message');
        }
      } catch (err) {
        setSendError('Network error — failed to send');
      } finally {
        setSendingLeadId(null);
      }
    } else {
      // Manual mode: open wa.me link
      const msg = messageTemplate
        .replace(/\{name\}/g, lead.name || '')
        .replace(/\{business\}/g, lead.name || '');

      const cleanPhone = lead.phone.replace(/\D/g, '');
      const waUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`;
      window.open(waUrl, '_blank');

      try {
        await navigator.clipboard.writeText(msg);
      } catch {}

      await updateStatus(lead.id, 'sent');
      refreshDailyCount();
    }
  };

  // Refresh daily count from server
  const refreshDailyCount = async () => {
    try {
      const res = await fetch('/api/outreach/daily-count');
      const data = await res.json();
      setDailyCount(data.count || 0);
    } catch {}
  };

  // Reset daily counter via server
  const resetDailyCounter = async () => {
    try {
      await fetch('/api/outreach/daily-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      setDailyCount(0);
    } catch {}
  };

  // Image upload
  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await fetch('/api/outreach/upload-image', { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        const preview = URL.createObjectURL(file);
        setAttachedImage({ id: data.imageId, preview });
      } else {
        alert(data.error || 'Failed to upload image');
      }
    } catch {
      alert('Failed to upload image');
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const removeImage = async () => {
    if (!attachedImage) return;
    try {
      await fetch('/api/outreach/upload-image', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageId: attachedImage.id }),
      });
    } catch {}
    URL.revokeObjectURL(attachedImage.preview);
    setAttachedImage(null);
  };

  // Export
  const exportProgress = () => {
    if (selectedJobId) {
      window.open(`/api/export/${selectedJobId}`, '_blank');
    }
  };

  // ===========================
  // WHATSAPP CONNECTION
  // ===========================
  const fetchWAStatus = async () => {
    try {
      const res = await fetch('/api/whatsapp/status');
      const data = await res.json();
      setWaStatus(data);
    } catch {}
  };

  const connectWhatsApp = async () => {
    setShowConnectModal(true);
    setWaStatus({ connected: false, connectionState: 'connecting' });
    try {
      const res = await fetch('/api/whatsapp/connect', { method: 'POST' });
      const data = await res.json();
      if (data.connectionState) {
        setWaStatus(data);
      } else {
        await fetchWAStatus();
      }
    } catch (err) {
      console.error('WhatsApp connect error:', err);
      await fetchWAStatus();
    }
  };

  const disconnectWhatsApp = async () => {
    try {
      await fetch('/api/whatsapp/disconnect', { method: 'POST' });
      setWaStatus({ connected: false, connectionState: 'disconnected' });
      setSendMode('manual');
      setShowConnectModal(false);
    } catch {}
  };

  // Poll WA status while modal is open
  useEffect(() => {
    if (showConnectModal) {
      const poll = setInterval(fetchWAStatus, 2000);
      waStatusPollRef.current = poll;
      return () => clearInterval(poll);
    } else if (waStatusPollRef.current) {
      clearInterval(waStatusPollRef.current);
    }
  }, [showConnectModal]);

  // Fetch WA status on mount
  useEffect(() => {
    fetchWAStatus();
  }, []);

  // If mode is auto but WA disconnected, switch back
  useEffect(() => {
    if (sendMode === 'auto' && !waStatus.connected) {
      setSendMode('manual');
    }
  }, [waStatus.connected, sendMode]);

  // ===========================
  // RESET LEADS
  // ===========================
  const resetAllLeads = async () => {
    if (!selectedJobId) return;
    if (!confirm('Reset all leads in this job back to pending?')) return;
    try {
      await fetch('/api/outreach/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: selectedJobId }),
      });
      fetchLeads(selectedJobId);
      fetchStats(selectedJobId);
    } catch {}
  };

  const resetLeadsByStatus = async (status: 'sent' | 'skipped' | 'nowa') => {
    if (!selectedJobId) return;
    const labelMap: Record<string, string> = { sent: 'sent', skipped: 'skipped', nowa: 'No WA' };
    const count = stats[status];
    if (!confirm(`Reset all ${count} ${labelMap[status]} leads to pending?`)) return;
    try {
      await fetch('/api/outreach/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: selectedJobId, status }),
      });
      fetchLeads(selectedJobId);
      fetchStats(selectedJobId);
    } catch {}
  };

  // ===========================
  // BULK SEND
  // ===========================
  const startBulkSend = async () => {
    if (!selectedJobId || !messageTemplate) return;
    if (sendMode === 'manual') {
      alert('Bulk send is only available in Auto mode. Connect WhatsApp and switch to Auto Send first.');
      return;
    }
    try {
      const res = await fetch('/api/outreach/bulk-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: selectedJobId, message: messageTemplate, mode: sendMode, imageId: attachedImage?.id }),
      });
      const data = await res.json();
      if (data.success) {
        setBulkSending(true);
        startProgressPolling();
      } else {
        alert(data.error || 'Failed to start bulk send');
      }
    } catch {}
  };

  const startProgressPolling = () => {
    if (progressPollRef.current) clearInterval(progressPollRef.current);
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/outreach/send-progress/${selectedJobId}`);
        const data: SendProgress = await res.json();
        setSendProgress(data);

        if (['completed', 'stopped', 'failed'].includes(data.status)) {
          clearInterval(poll);
          progressPollRef.current = null;
          // Refresh leads and stats
          fetchLeads(selectedJobId);
          fetchStats(selectedJobId);
          refreshDailyCount();
        }
      } catch {}
    }, 2000);
    progressPollRef.current = poll;
  };

  const stopBulkSend = async () => {
    try {
      await fetch('/api/outreach/bulk-send/stop', { method: 'POST' });
    } catch {}
  };

  const pauseResumeBulkSend = async (action: 'pause' | 'resume') => {
    try {
      await fetch('/api/outreach/bulk-send/pause', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
    } catch {}
  };

  // Cleanup polls on unmount
  useEffect(() => {
    return () => {
      if (progressPollRef.current) clearInterval(progressPollRef.current);
      if (waStatusPollRef.current) clearInterval(waStatusPollRef.current);
    };
  }, []);

  // Status badge config
  const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
    pending: { bg: 'bg-gray-500/15 border-gray-500/30', text: 'text-gray-400', label: 'Pending' },
    sent: { bg: 'bg-emerald-500/15 border-emerald-500/30', text: 'text-emerald-400', label: 'Sent' },
    skipped: { bg: 'bg-amber-500/15 border-amber-500/30', text: 'text-amber-400', label: 'Skipped' },
    nowa: { bg: 'bg-red-500/15 border-red-500/30', text: 'text-red-400', label: 'No WhatsApp' },
  };

  const filters = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'sent', label: 'Sent' },
    { value: 'skipped', label: 'Skipped' },
    { value: 'nowa', label: 'No WhatsApp' },
  ];

  const isBulkActive = sendProgress && ['running', 'paused'].includes(sendProgress.status);

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-gray-100">
      {/* Grid background */}
      <div
        className="fixed inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.1) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.1) 1px,transparent 1px)',
          backgroundSize: '60px 60px',
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Outreach Dashboard</h1>
            <p className="text-xs text-gray-500">Send WhatsApp messages to scraped leads</p>
          </div>

          {/* Daily Counter */}
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${
              dailyCount >= 50
                ? 'bg-red-500/10 border-red-500/30'
                : dailyCount >= 40
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-emerald-500/10 border-emerald-500/20'
            }`}>
              <span className={`text-xs font-medium ${
                dailyCount >= 50 ? 'text-red-400' : dailyCount >= 40 ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                Today: {dailyCount} / 50
              </span>
            </div>
            <button
              onClick={resetDailyCounter}
              className="text-[10px] text-gray-600 hover:text-gray-400 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Daily limit warnings */}
        {dailyCount >= 50 && (
          <div className="mb-4 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
            Daily send limit reached (50). Consider pausing to avoid WhatsApp restrictions.
          </div>
        )}
        {dailyCount >= 40 && dailyCount < 50 && (
          <div className="mb-4 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-sm text-amber-400">
            Approaching daily send limit ({dailyCount}/50). Slow down to avoid WhatsApp restrictions.
          </div>
        )}

        <div className="flex gap-5">
          {/* ======== LEFT SIDEBAR ======== */}
          <div className="w-80 flex-shrink-0 space-y-4">
            {/* WhatsApp Connection Indicator */}
            <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
              <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-2 block">
                WhatsApp Connection
              </label>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${
                    waStatus.connected ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-red-400'
                  }`} />
                  <span className={`text-xs font-medium ${waStatus.connected ? 'text-emerald-400' : 'text-gray-400'}`}>
                    {waStatus.connected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                <button
                  onClick={waStatus.connected ? disconnectWhatsApp : connectWhatsApp}
                  className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-all border ${
                    waStatus.connected
                      ? 'text-red-400 border-red-500/30 hover:bg-red-500/10'
                      : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                  }`}
                >
                  {waStatus.connected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            </div>

            {/* Job Selector */}
            <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
              <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-2 block">
                Select Job
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full bg-[#0a0a0f] border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-emerald-500/50"
              >
                <option value="">Choose a completed job...</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.query} in {job.location} - {job.total_results} leads - {new Date(job.created_at).toLocaleDateString()}
                  </option>
                ))}
              </select>

              {selectedJobId && (
                <button
                  onClick={exportProgress}
                  className="mt-3 w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-lg text-xs font-medium transition-all border border-emerald-500/20"
                >
                  Export Progress
                </button>
              )}
            </div>

            {/* Mode Toggle */}
            <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
              <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-2 block">
                Send Mode
              </label>
              <div className="flex gap-2">
                <button
                  onClick={() => setSendMode('manual')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                    sendMode === 'manual'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'text-gray-500 border-gray-700 hover:text-gray-300'
                  }`}
                >
                  Manual (wa.me)
                </button>
                <button
                  onClick={() => waStatus.connected && setSendMode('auto')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                    sendMode === 'auto'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : waStatus.connected
                      ? 'text-gray-500 border-gray-700 hover:text-gray-300'
                      : 'text-gray-700 border-gray-800 cursor-not-allowed opacity-50'
                  }`}
                  disabled={!waStatus.connected}
                >
                  Auto Send
                </button>
              </div>
              {!waStatus.connected && sendMode === 'manual' && (
                <p className="text-[10px] text-gray-600 mt-2">Connect WhatsApp to enable auto mode</p>
              )}
            </div>

            {/* Message Editor */}
            <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
              <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-2 block">
                Message Template
              </label>
              <textarea
                dir="rtl"
                value={messageTemplate}
                onChange={(e) => updateTemplate(e.target.value)}
                rows={10}
                className="w-full bg-[#0a0a0f] border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-emerald-500/50 resize-none font-sans leading-relaxed"
              />
              <p className="text-[10px] text-gray-600 mt-2">
                Placeholders: <code className="text-emerald-500/70">{'{name}'}</code> <code className="text-emerald-500/70">{'{business}'}</code>
              </p>

              {/* Image Attachment */}
              <div className="mt-3 pt-3 border-t border-gray-800/40">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />

                {attachedImage ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={attachedImage.preview}
                      alt="Attached"
                      className="w-12 h-12 rounded-lg object-cover border border-gray-700"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-gray-400 truncate">Image attached</p>
                    </div>
                    <button
                      onClick={removeImage}
                      disabled={!!isBulkActive}
                      className="text-xs text-red-400/70 hover:text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    disabled={uploadingImage || !!isBulkActive}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-gray-500 border border-dashed border-gray-700 hover:border-gray-600 hover:text-gray-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {uploadingImage ? 'Uploading...' : 'Attach Image'}
                  </button>
                )}

                {sendMode === 'manual' && attachedImage && (
                  <div className="mt-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-[10px] text-amber-400">
                    Image attachments only work in Auto mode
                  </div>
                )}
              </div>
            </div>

            {/* Send to All Pending Button — auto mode only */}
            {selectedJobId && stats.pending > 0 && sendMode === 'auto' && (
              <button
                onClick={startBulkSend}
                disabled={!!isBulkActive}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                  isBulkActive
                    ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                    : 'bg-emerald-500 text-black hover:bg-emerald-400 active:scale-[0.98] shadow-lg shadow-emerald-500/20'
                }`}
              >
                Auto Send to All Pending
                <span className="text-xs opacity-70">({stats.pending})</span>
              </button>
            )}
            {selectedJobId && stats.pending > 0 && sendMode === 'manual' && (
              <div className="w-full px-4 py-3 rounded-xl text-xs text-gray-500 bg-[#12121a] border border-gray-800/60 text-center">
                Bulk send requires Auto mode. Connect WhatsApp and switch to Auto Send.
              </div>
            )}

            {/* Stats */}
            {selectedJobId && (
              <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-[11px] text-gray-500 uppercase tracking-wider">
                    Statistics
                  </label>
                  {(stats.sent > 0 || stats.skipped > 0 || stats.nowa > 0) && (
                    <button
                      onClick={resetAllLeads}
                      className="text-[10px] text-red-400/60 hover:text-red-400 transition-colors"
                    >
                      Reset All
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {[
                    { label: 'Total', value: stats.total, color: 'text-gray-300', resetKey: null },
                    { label: 'Pending', value: stats.pending, color: 'text-gray-400', resetKey: null },
                    { label: 'Sent', value: stats.sent, color: 'text-emerald-400', resetKey: 'sent' as const },
                    { label: 'Skipped', value: stats.skipped, color: 'text-amber-400', resetKey: 'skipped' as const },
                    { label: 'No WA', value: stats.nowa, color: 'text-red-400', resetKey: 'nowa' as const },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{s.label}</span>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-mono ${s.color}`}>{s.value}</span>
                        {s.resetKey && s.value > 0 && (
                          <button
                            onClick={() => resetLeadsByStatus(s.resetKey!)}
                            className="text-[10px] text-gray-600 hover:text-gray-400 transition-colors"
                            title={`Reset ${s.label} to pending`}
                          >
                            ↺
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ======== RIGHT AREA ======== */}
          <div className="flex-1 min-w-0">
            {/* Bulk Send Progress Panel */}
            {sendProgress && sendProgress.status !== 'idle' && (
              <div className="mb-4 bg-[#12121a] border border-gray-800/60 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${
                      sendProgress.status === 'running' ? 'bg-emerald-400 animate-pulse' :
                      sendProgress.status === 'paused' ? 'bg-amber-400' :
                      sendProgress.status === 'completed' ? 'bg-emerald-400' :
                      'bg-red-400'
                    }`} />
                    <span className="text-xs font-medium text-gray-300 uppercase">
                      Bulk Send — {sendProgress.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {sendProgress.status === 'running' && (
                      <button
                        onClick={() => pauseResumeBulkSend('pause')}
                        className="px-3 py-1 rounded-lg text-[11px] font-medium text-amber-400 border border-amber-500/30 hover:bg-amber-500/10 transition-all"
                      >
                        Pause
                      </button>
                    )}
                    {sendProgress.status === 'paused' && (
                      <button
                        onClick={() => pauseResumeBulkSend('resume')}
                        className="px-3 py-1 rounded-lg text-[11px] font-medium text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 transition-all"
                      >
                        Resume
                      </button>
                    )}
                    {['running', 'paused'].includes(sendProgress.status) && (
                      <button
                        onClick={stopBulkSend}
                        className="px-3 py-1 rounded-lg text-[11px] font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-all"
                      >
                        Stop
                      </button>
                    )}
                    {['completed', 'stopped', 'failed'].includes(sendProgress.status) && (
                      <button
                        onClick={() => { setSendProgress(null); setBulkSending(false); }}
                        className="px-3 py-1 rounded-lg text-[11px] font-medium text-gray-400 border border-gray-700 hover:bg-gray-800 transition-all"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-gray-800 rounded-full h-2 mb-3">
                  <div
                    className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${sendProgress.total > 0 ? ((sendProgress.sent + sendProgress.failed + sendProgress.skipped) / sendProgress.total) * 100 : 0}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-4">
                    <span>Sent: <span className="text-emerald-400 font-mono">{sendProgress.sent}</span></span>
                    <span>Failed: <span className="text-red-400 font-mono">{sendProgress.failed}</span></span>
                    <span>Skipped: <span className="text-amber-400 font-mono">{sendProgress.skipped}</span></span>
                    <span>Total: <span className="text-gray-300 font-mono">{sendProgress.total}</span></span>
                  </div>
                  <div className="flex items-center gap-3">
                    {sendProgress.currentLeadName && (
                      <span className="text-gray-400 truncate max-w-[150px]">
                        Sending to: {sendProgress.currentLeadName}
                      </span>
                    )}
                    {sendProgress.eta && (
                      <span className="text-gray-500">ETA: {sendProgress.eta}</span>
                    )}
                  </div>
                </div>

                {sendProgress.error && (
                  <div className="mt-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-1.5">
                    {sendProgress.error}
                  </div>
                )}
              </div>
            )}

            {/* Send Error Banner */}
            {sendError && (
              <div className="mb-4 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400 flex items-center justify-between">
                <span>{sendError}</span>
                <button onClick={() => setSendError(null)} className="text-red-400/60 hover:text-red-400 ml-3">&times;</button>
              </div>
            )}

            {/* Filters & Search */}
            {selectedJobId && (
              <div className="flex items-center gap-3 mb-4">
                <div className="flex gap-1 bg-[#12121a] p-1 rounded-lg border border-gray-800/40">
                  {filters.map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setFilterStatus(f.value)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                        filterStatus === f.value
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'text-gray-500 hover:text-gray-300 border border-transparent'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name or address..."
                  className="flex-1 bg-[#12121a] border border-gray-800/60 rounded-lg px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-emerald-500/50 placeholder-gray-600"
                />
              </div>
            )}

            {/* Lead Cards */}
            {!selectedJobId ? (
              <div className="bg-[#12121a] border border-gray-800/60 border-dashed rounded-xl p-16 text-center">
                <p className="text-gray-400 text-sm font-medium">Select a job to start outreach</p>
                <p className="text-gray-600 text-xs mt-1.5">Choose a completed scraping job from the sidebar</p>
              </div>
            ) : isLoading ? (
              <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-12 text-center">
                <div className="text-gray-500 text-sm">Loading leads...</div>
              </div>
            ) : leads.length === 0 ? (
              <div className="bg-[#12121a] border border-gray-800/60 border-dashed rounded-xl p-12 text-center">
                <div className="text-gray-500 text-sm">No leads match your filters</div>
              </div>
            ) : (
              <div className="space-y-2">
                {leads.map((lead) => {
                  const cfg = statusConfig[lead.outreach_status] || statusConfig.pending;
                  const hasPhone = !!lead.phone;
                  const isSent = lead.outreach_status === 'sent';
                  const isActioned = lead.outreach_status === 'skipped' || lead.outreach_status === 'nowa';

                  return (
                    <div
                      key={lead.id}
                      className={`bg-[#12121a] border border-gray-800/60 rounded-xl px-5 py-4 transition-all ${
                        lead.outreach_status === 'nowa' ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        {/* Lead Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-sm font-medium text-gray-200 truncate">{lead.name || 'Unknown'}</h3>
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${cfg.bg} ${cfg.text}`}>
                              {cfg.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-gray-500">
                            {lead.phone && (
                              <span className="font-mono text-gray-400">{lead.phone}</span>
                            )}
                            {!lead.phone && (
                              <span className="text-gray-600 italic">No phone</span>
                            )}
                            {lead.address && (
                              <span className="truncate max-w-[250px]">{lead.address}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-600">
                            {lead.rating && (
                              <span>
                                <span className="text-amber-400">★</span> {lead.rating}
                                {lead.review_count ? ` (${lead.review_count})` : ''}
                              </span>
                            )}
                            {lead.category && <span>{lead.category}</span>}
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {isSent ? (
                            <>
                              <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                Sent
                              </span>
                              <button
                                onClick={() => updateStatus(lead.id, 'pending')}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 transition-all"
                              >
                                Reset
                              </button>
                            </>
                          ) : isActioned ? (
                            <button
                              onClick={() => updateStatus(lead.id, 'pending')}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 transition-all"
                            >
                              Undo
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => sendMessage(lead)}
                                disabled={!hasPhone || sendingLeadId === lead.id}
                                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                  sendingLeadId === lead.id
                                    ? 'bg-emerald-500/50 text-black/60 cursor-wait'
                                    : hasPhone
                                    ? 'bg-emerald-500 text-black hover:bg-emerald-400 active:scale-[0.97]'
                                    : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                }`}
                              >
                                {sendingLeadId === lead.id ? (
                                  <span className="flex items-center gap-1.5">
                                    <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                    Sending...
                                  </span>
                                ) : sendMode === 'auto' ? 'Auto Send' : 'Send'}
                              </button>
                              <button
                                onClick={() => updateStatus(lead.id, 'nowa')}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-400/70 hover:text-red-400 border border-red-500/20 hover:border-red-500/40 transition-all"
                              >
                                No WA
                              </button>
                              <button
                                onClick={() => updateStatus(lead.id, 'skipped')}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 transition-all"
                              >
                                Skip
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => deleteLead(lead.id)}
                            title="Delete lead"
                            className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-[11px] text-gray-700">
          WhatsApp outreach tool · Daily limit: 50 messages · {sendMode === 'auto' ? 'Auto mode via Baileys' : 'Manual mode via wa.me links'}
        </div>
      </div>

      {/* ======== WHATSAPP CONNECT MODAL ======== */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#12121a] border border-gray-800 rounded-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-200">Connect WhatsApp</h2>
              <button
                onClick={() => setShowConnectModal(false)}
                className="text-gray-500 hover:text-gray-300 transition-colors text-lg leading-none"
              >
                &times;
              </button>
            </div>

            {waStatus.connectionState === 'connected' ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
                  <span className="text-emerald-400 text-xl">✓</span>
                </div>
                <p className="text-sm text-emerald-400 font-medium mb-1">Connected Successfully</p>
                <p className="text-xs text-gray-500 mb-4">WhatsApp is ready to send messages</p>
                <button
                  onClick={disconnectWhatsApp}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-all"
                >
                  Disconnect
                </button>
              </div>
            ) : waStatus.connectionState === 'qr_needed' && waStatus.qrCode ? (
              <div className="text-center">
                <div className="bg-white rounded-xl p-4 inline-block mb-4">
                  <img src={waStatus.qrCode} alt="QR Code" className="w-56 h-56" />
                </div>
                <p className="text-xs text-gray-400 mb-1">
                  Scan with WhatsApp
                </p>
                <p className="text-[11px] text-gray-600">
                  Open WhatsApp &gt; Settings &gt; Linked Devices &gt; Link a Device
                </p>
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-gray-400">
                  {waStatus.connectionState === 'connecting' ? 'Connecting...' : 'Initializing...'}
                </p>
                <button
                  onClick={connectWhatsApp}
                  className="mt-4 px-4 py-2 rounded-lg text-xs font-medium text-gray-300 border border-gray-700 hover:bg-gray-800 transition-all"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
