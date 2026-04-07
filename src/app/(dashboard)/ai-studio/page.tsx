'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Loader2, CheckCircle, XCircle, AlertTriangle, Trash2, Phone, Mail as MailIcon, Copy, Search } from 'lucide-react';

interface Job {
  id: string;
  query: string;
  location: string;
  status: string;
  totalResults: number;
}

interface CleanChange {
  leadId: string;
  leadName: string;
  action: string;
  changes: Record<string, unknown>;
  reason: string;
}

interface CleanResults {
  removed: number;
  fixed: number;
  flagged: number;
  unchanged: number;
  total: number;
}

const QUICK_ACTIONS = [
  { label: 'Remove duplicates', prompt: 'Remove duplicate leads based on name and address similarity' },
  { label: 'Fix phone formats', prompt: 'Format all phone numbers to international format' },
  { label: 'Validate emails', prompt: 'Validate email addresses and mark invalid ones' },
  { label: 'Remove no-contact', prompt: 'Remove leads that have no phone number and no email' },
  { label: 'Flag low-rated', prompt: 'Flag leads with rating below 3.0 as low priority' },
];

export default function AiStudioPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [cleaning, setCleaning] = useState(false);
  const [operationId, setOperationId] = useState<string | null>(null);
  const [cleanResults, setCleanResults] = useState<CleanResults | null>(null);
  const [cleanChanges, setCleanChanges] = useState<CleanChange[]>([]);
  const [cleanStatus, setCleanStatus] = useState<string>('');
  const [error, setError] = useState('');

  // Load completed scrape jobs
  useEffect(() => {
    fetch('/api/scrape/jobs?limit=50')
      .then((r) => r.json())
      .then((data) => {
        const completedJobs = (data.jobs || []).filter((j: Job) => j.status === 'completed' && j.totalResults > 0);
        setJobs(completedJobs);
      })
      .catch(() => {});
  }, []);

  // Poll cleaning operation
  const pollOperation = useCallback(async (opId: string) => {
    try {
      const res = await fetch(`/api/ai/clean/${opId}`);
      const data = await res.json();

      setCleanStatus(data.status);
      if (data.status === 'completed') {
        setCleanResults(data.results);
        setCleanChanges(data.changes || []);
        setOperationId(null);
        setCleaning(false);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!operationId) return;
    const interval = setInterval(() => pollOperation(operationId), 3000);
    return () => clearInterval(interval);
  }, [operationId, pollOperation]);

  const handleClean = async (cleanPrompt: string) => {
    if (!selectedJobId) {
      setError('Select a scrape job first');
      return;
    }

    setError('');
    setCleaning(true);
    setCleanResults(null);
    setCleanChanges([]);

    try {
      const res = await fetch('/api/ai/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scrapeJobId: selectedJobId, prompt: cleanPrompt }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to start cleaning');
        setCleaning(false);
        return;
      }

      setOperationId(data.operationId);
      setCleanStatus('processing');
    } catch {
      setError('Failed to start cleaning');
      setCleaning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">AI Studio</h1>
        <p className="text-gray-400 text-sm mt-1">Clean, research, and craft outreach with AI</p>
      </div>

      <Tabs defaultValue="clean" className="w-full">
        <TabsList className="bg-[#12121a] border border-gray-800/60">
          <TabsTrigger value="clean" className="data-[state=active]:bg-emerald-500/10 data-[state=active]:text-emerald-400">
            <Sparkles className="h-4 w-4 mr-2" /> Clean
          </TabsTrigger>
          <TabsTrigger value="research" className="data-[state=active]:bg-purple-500/10 data-[state=active]:text-purple-400">
            <Search className="h-4 w-4 mr-2" /> Research
          </TabsTrigger>
          <TabsTrigger value="craft" className="data-[state=active]:bg-blue-500/10 data-[state=active]:text-blue-400">
            <Copy className="h-4 w-4 mr-2" /> Craft
          </TabsTrigger>
        </TabsList>

        {/* CLEAN TAB */}
        <TabsContent value="clean" className="space-y-4 mt-4">
          {/* Job Selector */}
          <Card className="bg-[#12121a] border-gray-800/60">
            <CardContent className="pt-6 space-y-4">
              <div>
                <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-1.5 block">Select Scrape Job</label>
                <Select value={selectedJobId} onValueChange={(val) => setSelectedJobId(val || '')}>
                  <SelectTrigger className="bg-[#0a0a0f] border-gray-800">
                    <SelectValue placeholder="Choose a completed scrape job..." />
                  </SelectTrigger>
                  <SelectContent>
                    {jobs.map((job) => (
                      <SelectItem key={job.id} value={job.id}>
                        {job.query} in {job.location} ({job.totalResults} leads)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Prompt Input */}
              <div>
                <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-1.5 block">Cleaning Instructions</label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Describe what you want to clean (e.g., Remove duplicates and fix phone formats)"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="bg-[#0a0a0f] border-gray-800"
                  />
                  <Button
                    onClick={() => handleClean(prompt)}
                    disabled={cleaning || !prompt || !selectedJobId}
                    className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold shrink-0"
                  >
                    {cleaning ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="h-4 w-4 mr-1" /> Clean</>}
                  </Button>
                </div>
              </div>

              {/* Quick Actions */}
              <div>
                <label className="text-[11px] text-gray-500 uppercase tracking-wider mb-1.5 block">Quick Actions</label>
                <div className="flex flex-wrap gap-2">
                  {QUICK_ACTIONS.map((action) => (
                    <Button
                      key={action.label}
                      variant="outline"
                      size="sm"
                      disabled={cleaning || !selectedJobId}
                      onClick={() => handleClean(action.prompt)}
                      className="border-gray-700 text-gray-300 hover:text-white hover:border-emerald-500/30"
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              </div>

              {error && <p className="text-red-400 text-sm">{error}</p>}
            </CardContent>
          </Card>

          {/* Progress */}
          {cleaning && (
            <Card className="bg-[#12121a] border-gray-800/60">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3 mb-3">
                  <Loader2 className="h-5 w-5 text-emerald-400 animate-spin" />
                  <span className="text-sm text-gray-300">AI is cleaning your leads...</span>
                </div>
                <Progress value={cleanStatus === 'processing' ? 50 : 100} className="h-2" />
              </CardContent>
            </Card>
          )}

          {/* Results Summary */}
          {cleanResults && (
            <Card className="bg-[#12121a] border-gray-800/60">
              <CardHeader>
                <CardTitle className="text-lg text-white flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-emerald-400" />
                  Cleaning Complete
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-white">{cleanResults.total}</div>
                    <div className="text-xs text-gray-500">Total</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-400">{cleanResults.fixed}</div>
                    <div className="text-xs text-gray-500">Fixed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-400">{cleanResults.flagged}</div>
                    <div className="text-xs text-gray-500">Flagged</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-400">{cleanResults.removed}</div>
                    <div className="text-xs text-gray-500">Removed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-400">{cleanResults.unchanged}</div>
                    <div className="text-xs text-gray-500">Unchanged</div>
                  </div>
                </div>

                {/* Changes list */}
                {cleanChanges.length > 0 && (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {cleanChanges.map((change, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-[#0a0a0f] border border-gray-800/40">
                        <div className="mt-0.5">
                          {change.action === 'remove' && <Trash2 className="h-4 w-4 text-red-400" />}
                          {change.action === 'flag' && <AlertTriangle className="h-4 w-4 text-yellow-400" />}
                          {change.action === 'fix' && <CheckCircle className="h-4 w-4 text-green-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-white">{change.leadName || 'Unknown'}</span>
                            <Badge variant="outline" className={
                              change.action === 'remove' ? 'text-red-400 border-red-400/30' :
                              change.action === 'flag' ? 'text-yellow-400 border-yellow-400/30' :
                              'text-green-400 border-green-400/30'
                            }>
                              {change.action}
                            </Badge>
                          </div>
                          <p className="text-xs text-gray-400 mt-1">{change.reason || JSON.stringify(change.changes)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* RESEARCH TAB — Placeholder for Phase 7 */}
        <TabsContent value="research" className="mt-4">
          <Card className="bg-[#12121a] border-gray-800/60">
            <CardContent className="pt-6">
              <div className="text-center py-12">
                <Search className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300">AI Lead Research</h3>
                <p className="text-sm text-gray-500 mt-2">Coming soon — Research individual leads with AI-powered website analysis</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CRAFT TAB — Placeholder for Phase 8 */}
        <TabsContent value="craft" className="mt-4">
          <Card className="bg-[#12121a] border-gray-800/60">
            <CardContent className="pt-6">
              <div className="text-center py-12">
                <Copy className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300">AI Message Crafting</h3>
                <p className="text-sm text-gray-500 mt-2">Coming soon — Craft personalized outreach messages for WhatsApp and email</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
