'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Search, Download, MapPin, Loader2, Star, Phone, Globe, ArrowUpDown } from 'lucide-react';

interface Lead {
  id: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
  cleanStatus: string;
  priority: string;
}

interface Job {
  id: string;
  query: string;
  location: string;
  status: string;
  totalResults: number;
  progress: number;
  progressStatus: string;
  createdAt: string;
  completedAt: string | null;
}

type SortField = 'name' | 'rating' | 'reviewCount' | 'category';
type SortDir = 'asc' | 'desc';

export default function ScraperPage() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [maxLeads, setMaxLeads] = useState(50);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);

  const [sortField, setSortField] = useState<SortField>('rating');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filterText, setFilterText] = useState('');

  // Load past jobs
  useEffect(() => {
    fetch('/api/scrape/jobs')
      .then((r) => r.json())
      .then((data) => setJobs(data.jobs || []))
      .catch(() => {});
  }, [activeJob?.status]);

  // Poll active job
  const pollJob = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/scrape/${jobId}`);
      const data = await res.json();
      setActiveJob(data.job);
      setLeads(data.leads || []);

      if (data.job.status === 'completed' || data.job.status === 'failed') {
        setActiveJobId(null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!activeJobId) return;
    pollJob(activeJobId);
    const interval = setInterval(() => pollJob(activeJobId), 3000);
    return () => clearInterval(interval);
  }, [activeJobId, pollJob]);

  const handleScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, location, maxLeads }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to start scrape');
        return;
      }

      setActiveJobId(data.jobId);
      setActiveJob({ id: data.jobId, query, location, status: 'pending', totalResults: 0, progress: 0, progressStatus: 'Starting...', createdAt: new Date().toISOString(), completedAt: null });
      setLeads([]);
    } catch {
      setError('Failed to start scrape');
    } finally {
      setLoading(false);
    }
  };

  const loadJob = async (jobId: string) => {
    const res = await fetch(`/api/scrape/${jobId}`);
    const data = await res.json();
    setActiveJob(data.job);
    setLeads(data.leads || []);
    if (data.job.status !== 'completed' && data.job.status !== 'failed') {
      setActiveJobId(jobId);
    }
  };

  const handleExport = () => {
    if (!activeJob) return;
    window.open(`/api/scrape/export/${activeJob.id}`, '_blank');
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredLeads = leads
    .filter((lead) => {
      if (!filterText) return true;
      const search = filterText.toLowerCase();
      return (
        lead.name?.toLowerCase().includes(search) ||
        lead.category?.toLowerCase().includes(search) ||
        lead.address?.toLowerCase().includes(search) ||
        lead.phone?.includes(search)
      );
    })
    .sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * dir;
      return String(aVal).localeCompare(String(bVal)) * dir;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Lead Scraper</h1>
        <p className="text-gray-400 text-sm mt-1">Find business leads from Google Maps</p>
      </div>

      {/* Scrape Form */}
      <Card className="bg-[#12121a] border-gray-800/60">
        <CardContent className="pt-6">
          <form onSubmit={handleScrape} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Business type (e.g., Coffee Shops)"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-10 bg-[#0a0a0f] border-gray-800"
                  required
                />
              </div>
            </div>
            <div className="flex-1">
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Location (e.g., London, UK)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="pl-10 bg-[#0a0a0f] border-gray-800"
                  required
                />
              </div>
            </div>
            <div className="w-24">
              <Input
                type="number"
                min={5}
                max={500}
                value={maxLeads}
                onChange={(e) => setMaxLeads(Number(e.target.value))}
                className="bg-[#0a0a0f] border-gray-800"
                placeholder="Leads"
              />
            </div>
            <Button type="submit" disabled={loading || !!activeJobId} className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Scrape'}
            </Button>
          </form>
          {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </CardContent>
      </Card>

      {/* Active Job Progress */}
      {activeJob && (activeJob.status === 'pending' || activeJob.status === 'scraping') && (
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-400">{activeJob.progressStatus || 'Processing...'}</span>
              <Badge variant="outline" className="text-emerald-400 border-emerald-400/30">
                {activeJob.progress}%
              </Badge>
            </div>
            <Progress value={activeJob.progress} className="h-2" />
          </CardContent>
        </Card>
      )}

      {/* Results Table */}
      {activeJob && leads.length > 0 && (
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg text-white">
              Results: {activeJob.query} in {activeJob.location}
              <Badge className="ml-2" variant="secondary">{leads.length} leads</Badge>
            </CardTitle>
            <div className="flex gap-2">
              <Input
                placeholder="Filter..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="w-48 bg-[#0a0a0f] border-gray-800 h-9"
              />
              <Button variant="outline" size="sm" onClick={handleExport} className="border-gray-700">
                <Download className="h-4 w-4 mr-1" /> Excel
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-gray-800 hover:bg-transparent">
                    <TableHead className="text-gray-400 w-8">#</TableHead>
                    <TableHead className="text-gray-400 cursor-pointer" onClick={() => handleSort('name')}>
                      Business <ArrowUpDown className="inline h-3 w-3 ml-1" />
                    </TableHead>
                    <TableHead className="text-gray-400 cursor-pointer" onClick={() => handleSort('category')}>
                      Category <ArrowUpDown className="inline h-3 w-3 ml-1" />
                    </TableHead>
                    <TableHead className="text-gray-400 cursor-pointer" onClick={() => handleSort('rating')}>
                      Rating <ArrowUpDown className="inline h-3 w-3 ml-1" />
                    </TableHead>
                    <TableHead className="text-gray-400 cursor-pointer" onClick={() => handleSort('reviewCount')}>
                      Reviews <ArrowUpDown className="inline h-3 w-3 ml-1" />
                    </TableHead>
                    <TableHead className="text-gray-400">Phone</TableHead>
                    <TableHead className="text-gray-400">Website</TableHead>
                    <TableHead className="text-gray-400">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead, i) => (
                    <TableRow key={lead.id} className="border-gray-800/40">
                      <TableCell className="text-gray-500 text-xs">{i + 1}</TableCell>
                      <TableCell>
                        <div className="font-medium text-white text-sm">{lead.name || 'N/A'}</div>
                        <div className="text-xs text-gray-500 truncate max-w-[200px]">{lead.address}</div>
                      </TableCell>
                      <TableCell className="text-gray-300 text-sm">{lead.category || '—'}</TableCell>
                      <TableCell>
                        {lead.rating ? (
                          <div className="flex items-center gap-1">
                            <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                            <span className="text-sm text-white">{lead.rating}</span>
                          </div>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-gray-300 text-sm">{lead.reviewCount ?? '—'}</TableCell>
                      <TableCell>
                        {lead.phone ? (
                          <div className="flex items-center gap-1 text-sm text-gray-300">
                            <Phone className="h-3 w-3" />
                            {lead.phone}
                          </div>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {lead.website ? (
                          <a href={lead.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-emerald-400 hover:text-emerald-300">
                            <Globe className="h-3 w-3" />
                            Visit
                          </a>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={
                          lead.cleanStatus === 'cleaned' ? 'text-green-400 border-green-400/30' :
                          lead.cleanStatus === 'flagged' ? 'text-yellow-400 border-yellow-400/30' :
                          'text-gray-400 border-gray-600/30'
                        }>
                          {lead.cleanStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Past Jobs */}
      {jobs.length > 0 && (
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardHeader>
            <CardTitle className="text-lg text-white">Recent Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {jobs.map((job) => (
                <button
                  key={job.id}
                  onClick={() => loadJob(job.id)}
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-[#0a0a0f] hover:bg-[#16161f] border border-gray-800/40 transition-colors text-left"
                >
                  <div>
                    <span className="text-sm text-white font-medium">{job.query}</span>
                    <span className="text-gray-500 text-sm ml-2">in {job.location}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">{job.totalResults} leads</span>
                    <Badge variant="outline" className={
                      job.status === 'completed' ? 'text-green-400 border-green-400/30' :
                      job.status === 'failed' ? 'text-red-400 border-red-400/30' :
                      job.status === 'scraping' ? 'text-yellow-400 border-yellow-400/30' :
                      'text-gray-400 border-gray-600/30'
                    }>
                      {job.status}
                    </Badge>
                    <span className="text-xs text-gray-600">{new Date(job.createdAt).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
