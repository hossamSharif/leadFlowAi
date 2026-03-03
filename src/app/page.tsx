'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

// ===========================
// TYPES
// ===========================
interface Lead {
  id: number;
  name: string;
  address: string;
  phone: string;
  website: string;
  rating: number | null;
  review_count: number | null;
  category: string;
  google_maps_url: string;
}

interface Job {
  id: string;
  query: string;
  location: string;
  status: string;
  total_results: number;
  created_at: string;
}

// ===========================
// MAIN PAGE
// ===========================
export default function Home() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [activeTab, setActiveTab] = useState<'scrape' | 'history'>('scrape');
  const [sortBy, setSortBy] = useState('rating');
  const [isLoading, setIsLoading] = useState(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Load jobs on mount
  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch {}
  };

  // Poll progress while scraping
  useEffect(() => {
    if (!activeJobId) return;

    const poll = async () => {
      try {
        const res = await fetch(`/api/progress/${activeJobId}`);
        const data = await res.json();

        setProgress(data.progress || 0);
        setStatusText(data.status || '');

        if (data.status === 'completed' || data.progress >= 100) {
          // Scraping done — fetch results
          clearInterval(pollingRef.current!);
          pollingRef.current = null;
          setIsLoading(false);

          const jobRes = await fetch(`/api/jobs/${activeJobId}`);
          const jobData = await jobRes.json();
          setLeads(jobData.leads || []);
          setProgress(100);
          setStatusText(`Done! Found ${jobData.leads?.length || 0} businesses`);
          fetchJobs(); // Refresh history
        } else if (data.status?.startsWith('failed')) {
          clearInterval(pollingRef.current!);
          pollingRef.current = null;
          setIsLoading(false);
          setStatusText(data.status);
        }
      } catch {}
    };

    pollingRef.current = setInterval(poll, 2000);
    poll(); // Initial check

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [activeJobId]);

  // Start scraping
  const startScraping = useCallback(async () => {
    if (!query.trim() || !location.trim() || isLoading) return;

    setIsLoading(true);
    setLeads([]);
    setProgress(0);
    setStatusText('Starting...');

    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), location: location.trim() }),
      });

      const data = await res.json();

      if (data.jobId) {
        setActiveJobId(data.jobId);
      } else {
        setIsLoading(false);
        setStatusText('Failed to start scraping');
      }
    } catch (err) {
      setIsLoading(false);
      setStatusText('Network error — is the server running?');
    }
  }, [query, location, isLoading]);

  // Load a past job's results
  const loadJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      const data = await res.json();
      setLeads(data.leads || []);
      setActiveTab('scrape');
      setActiveJobId(jobId);
      setProgress(100);
      setStatusText(`Loaded ${data.leads?.length || 0} results`);
    } catch {}
  };

  // Export Excel
  const exportExcel = (jobId: string) => {
    window.open(`/api/export/${jobId}`, '_blank');
  };

  // Sort leads
  const sortedLeads = [...leads].sort((a, b) => {
    if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
    if (sortBy === 'reviews') return (b.review_count || 0) - (a.review_count || 0);
    return (a.name || '').localeCompare(b.name || '');
  });

  const completedJobs = jobs.filter((j) => j.status === 'completed');
  const totalLeads = completedJobs.reduce((s, j) => s + (j.total_results || 0), 0);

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

      <div className="relative max-w-6xl mx-auto px-4 py-6">
        {/* ======== HEADER ======== */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Maps Lead Scraper</h1>
              <p className="text-xs text-gray-500">Local Edition · Free · Unlimited</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-400 font-medium">localhost:3000</span>
          </div>
        </div>

        {/* ======== STATS ======== */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Total Leads', value: totalLeads, icon: '👥' },
            { label: 'Searches', value: completedJobs.length, icon: '🔍' },
            { label: 'With Phone', value: leads.filter((l) => l.phone).length, icon: '📞' },
            { label: 'Cost', value: '$0', icon: '💰' },
          ].map((s, i) => (
            <div key={i} className="bg-[#12121a] border border-gray-800/60 rounded-xl px-4 py-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-gray-500 uppercase tracking-wider">{s.label}</span>
                <span className="text-sm">{s.icon}</span>
              </div>
              <div className="text-xl font-semibold">{typeof s.value === 'number' ? s.value.toLocaleString() : s.value}</div>
            </div>
          ))}
        </div>

        {/* ======== TABS ======== */}
        <div className="flex gap-1 mb-5 bg-[#12121a] p-1 rounded-lg w-fit border border-gray-800/40">
          {(['scrape', 'history'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === tab
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-gray-500 hover:text-gray-300 border border-transparent'
              }`}
            >
              {tab === 'scrape' ? '⚡ Scrape' : '📋 History'}
            </button>
          ))}
        </div>

        {/* ======== SCRAPE TAB ======== */}
        {activeTab === 'scrape' && (
          <>
            {/* Search Form */}
            <div className="bg-[#12121a] border border-gray-800/60 rounded-xl p-5 mb-5">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-1.5 block">
                    Business Type
                  </label>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Restaurants, Hotels, Clinics..."
                    className="w-full bg-[#0a0a0f] border border-gray-800 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500/50 placeholder-gray-600 transition-all"
                    onKeyDown={(e) => e.key === 'Enter' && startScraping()}
                  />
                </div>
                <div className="flex-1">
                  <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-1.5 block">
                    Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Riyadh, Saudi Arabia"
                    className="w-full bg-[#0a0a0f] border border-gray-800 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500/50 placeholder-gray-600 transition-all"
                    onKeyDown={(e) => e.key === 'Enter' && startScraping()}
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={startScraping}
                    disabled={isLoading || !query.trim() || !location.trim()}
                    className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                      isLoading
                        ? 'bg-emerald-500/20 text-emerald-400 cursor-wait'
                        : !query.trim() || !location.trim()
                        ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400 active:scale-[0.98] shadow-lg shadow-emerald-500/20'
                    }`}
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Scraping...
                      </span>
                    ) : (
                      '🔍 Start Scraping'
                    )}
                  </button>
                </div>
              </div>

              {/* Progress */}
              {(isLoading || (progress > 0 && progress < 100)) && (
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs text-gray-500">{statusText}</span>
                    <span className="text-xs font-mono text-emerald-400">{Math.round(progress)}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Completion message */}
              {progress >= 100 && leads.length > 0 && !isLoading && (
                <div className="mt-3 flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-2">
                  <span className="text-sm text-emerald-400">
                    ✅ {statusText}
                  </span>
                  {activeJobId && (
                    <button
                      onClick={() => exportExcel(activeJobId)}
                      className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500 text-black rounded-md text-xs font-semibold hover:bg-emerald-400 transition-all"
                    >
                      📥 Download Excel
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Results Table */}
            {leads.length > 0 && (
              <div className="bg-[#12121a] border border-gray-800/60 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3 border-b border-gray-800/60">
                  <span className="text-sm text-gray-400">
                    <span className="text-emerald-400 font-semibold">{leads.length}</span> businesses
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="bg-[#0a0a0f] border border-gray-800 rounded-lg px-3 py-1.5 text-xs text-gray-400 focus:outline-none"
                    >
                      <option value="rating">Rating ↓</option>
                      <option value="reviews">Reviews ↓</option>
                      <option value="name">Name A-Z</option>
                    </select>
                    {activeJobId && (
                      <button
                        onClick={() => exportExcel(activeJobId)}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-lg text-xs font-medium transition-all border border-emerald-500/20"
                      >
                        📥 Export .xlsx
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[11px] text-gray-500 uppercase tracking-wider border-b border-gray-800/40">
                        <th className="px-4 py-2.5 text-left w-8">#</th>
                        <th className="px-3 py-2.5 text-left">Business</th>
                        <th className="px-3 py-2.5 text-left">Rating</th>
                        <th className="px-3 py-2.5 text-left">Phone</th>
                        <th className="px-3 py-2.5 text-left">Website</th>
                        <th className="px-3 py-2.5 text-left">Address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedLeads.map((lead, i) => (
                        <tr
                          key={lead.id}
                          className="border-b border-gray-800/20 hover:bg-white/[0.02] transition-colors animate-row"
                          style={{ animationDelay: `${i * 30}ms` }}
                        >
                          <td className="px-4 py-3 text-gray-600 text-xs">{i + 1}</td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-gray-200">{lead.name}</div>
                            <div className="text-[11px] text-gray-500 mt-0.5">{lead.category}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1">
                              <span className="text-amber-400">★</span>
                              <span className="text-xs">{lead.rating || '-'}</span>
                              <span className="text-[10px] text-gray-600">
                                ({lead.review_count?.toLocaleString() || 0})
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-gray-300">
                            {lead.phone || <span className="text-gray-700">—</span>}
                          </td>
                          <td className="px-3 py-3 text-xs text-emerald-400/80 max-w-[200px] truncate">
                            {lead.website || <span className="text-gray-700">—</span>}
                          </td>
                          <td className="px-3 py-3 text-xs text-gray-500 max-w-[250px] truncate">
                            {lead.address || <span className="text-gray-700">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!isLoading && leads.length === 0 && progress === 0 && (
              <div className="bg-[#12121a] border border-gray-800/60 border-dashed rounded-xl p-16 text-center">
                <div className="text-5xl mb-4">🗺️</div>
                <p className="text-gray-400 text-sm font-medium">Ready to scrape Google Maps</p>
                <p className="text-gray-600 text-xs mt-1.5">Enter a business type + location and press Start</p>
              </div>
            )}
          </>
        )}

        {/* ======== HISTORY TAB ======== */}
        {activeTab === 'history' && (
          <div className="bg-[#12121a] border border-gray-800/60 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-800/60 flex items-center justify-between">
              <span className="text-sm text-gray-400">Scraping History</span>
              <button onClick={fetchJobs} className="text-xs text-gray-600 hover:text-gray-400 transition-colors">
                ↻ Refresh
              </button>
            </div>

            {jobs.length === 0 ? (
              <div className="p-12 text-center text-gray-600 text-sm">No scraping jobs yet</div>
            ) : (
              <div className="divide-y divide-gray-800/30">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-sm">
                        {job.status === 'completed' ? '✅' : job.status === 'scraping' ? '⏳' : '❌'}
                      </div>
                      <div>
                        <div className="text-sm font-medium">
                          {job.query} <span className="text-gray-500 font-normal">in</span> {job.location}
                        </div>
                        <div className="text-xs text-gray-600 mt-0.5">
                          {new Date(job.created_at).toLocaleDateString()} ·{' '}
                          <span className={job.status === 'completed' ? 'text-emerald-500' : 'text-amber-500'}>
                            {job.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono text-emerald-400">{job.total_results} leads</span>
                      {job.status === 'completed' && (
                        <>
                          <button
                            onClick={() => loadJob(job.id)}
                            className="text-xs text-gray-500 hover:text-gray-300 px-3 py-1 rounded border border-gray-800 hover:border-gray-700 transition-colors"
                          >
                            View
                          </button>
                          <button
                            onClick={() => exportExcel(job.id)}
                            className="text-xs text-emerald-400 hover:text-emerald-300 px-3 py-1 rounded border border-emerald-500/20 hover:border-emerald-500/40 transition-colors"
                          >
                            Export .xlsx
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 text-center text-[11px] text-gray-700">
          Playwright + Next.js + SQLite · Running locally · No API costs · All data stored on your machine
        </div>
      </div>
    </div>
  );
}
