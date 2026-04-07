'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import UsageMeter from '@/components/nav/usage-meter';
import { Search, Sparkles, MessageCircle, Mail, Users, Brain, Zap, ArrowRight } from 'lucide-react';

interface UsageData {
  plan: string;
  usage: {
    leads: { used: number; limit: number };
    aiCredits: { used: number; limit: number };
    waMessages: { used: number; limit: number };
    emailSends: { used: number; limit: number };
  };
  cycleResetAt: string | null;
}

interface RecentJob {
  id: string;
  query: string;
  location: string;
  status: string;
  totalResults: number;
  createdAt: string;
}

export default function DashboardPage() {
  const [usageData, setUsageData] = useState<UsageData | null>(null);
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);

  useEffect(() => {
    fetch('/api/billing/usage')
      .then((r) => r.json())
      .then(setUsageData)
      .catch(() => {});

    fetch('/api/scrape/jobs?limit=5')
      .then((r) => r.json())
      .then((data) => setRecentJobs(data.jobs || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">Overview of your LeadFlow activity</p>
        </div>
        {usageData?.cycleResetAt && (
          <span className="text-xs text-gray-500">
            Cycle resets {new Date(usageData.cycleResetAt).toLocaleDateString()}
          </span>
        )}
      </div>

      {/* Usage Meters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardContent className="pt-5 pb-4">
            <UsageMeter
              label="Leads"
              used={usageData?.usage.leads.used ?? 0}
              limit={usageData?.usage.leads.limit ?? 50}
              icon={<Users className="h-4 w-4 text-blue-400" />}
            />
          </CardContent>
        </Card>
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardContent className="pt-5 pb-4">
            <UsageMeter
              label="AI Credits"
              used={usageData?.usage.aiCredits.used ?? 0}
              limit={usageData?.usage.aiCredits.limit ?? 10}
              icon={<Brain className="h-4 w-4 text-purple-400" />}
            />
          </CardContent>
        </Card>
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardContent className="pt-5 pb-4">
            <UsageMeter
              label="WhatsApp Messages"
              used={usageData?.usage.waMessages.used ?? 0}
              limit={usageData?.usage.waMessages.limit ?? 0}
              icon={<MessageCircle className="h-4 w-4 text-green-400" />}
            />
          </CardContent>
        </Card>
        <Card className="bg-[#12121a] border-gray-800/60">
          <CardContent className="pt-5 pb-4">
            <UsageMeter
              label="Email Sends"
              used={usageData?.usage.emailSends.used ?? 0}
              limit={usageData?.usage.emailSends.limit ?? 0}
              icon={<Mail className="h-4 w-4 text-orange-400" />}
            />
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/scraper">
          <Card className="bg-[#12121a] border-gray-800/60 hover:border-emerald-500/30 transition-colors cursor-pointer">
            <CardContent className="pt-5 pb-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <Search className="h-5 w-5 text-emerald-400" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-white">New Scrape</div>
                <div className="text-xs text-gray-500">Find business leads</div>
              </div>
              <ArrowRight className="h-4 w-4 text-gray-600" />
            </CardContent>
          </Card>
        </Link>
        <Link href="/ai-studio">
          <Card className="bg-[#12121a] border-gray-800/60 hover:border-purple-500/30 transition-colors cursor-pointer">
            <CardContent className="pt-5 pb-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-purple-400" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-white">AI Studio</div>
                <div className="text-xs text-gray-500">Clean, research, craft</div>
              </div>
              <ArrowRight className="h-4 w-4 text-gray-600" />
            </CardContent>
          </Card>
        </Link>
        <Link href="/whatsapp">
          <Card className="bg-[#12121a] border-gray-800/60 hover:border-green-500/30 transition-colors cursor-pointer">
            <CardContent className="pt-5 pb-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <Zap className="h-5 w-5 text-green-400" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-white">Connect WhatsApp</div>
                <div className="text-xs text-gray-500">Start outreach</div>
              </div>
              <ArrowRight className="h-4 w-4 text-gray-600" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Jobs */}
      <Card className="bg-[#12121a] border-gray-800/60">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg text-white">Recent Scrape Jobs</CardTitle>
          <Link href="/scraper">
            <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
              View all <ArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentJobs.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">No scrape jobs yet. Start by scraping some leads!</p>
          ) : (
            <div className="space-y-2">
              {recentJobs.map((job) => (
                <Link
                  key={job.id}
                  href="/scraper"
                  className="flex items-center justify-between p-3 rounded-lg bg-[#0a0a0f] hover:bg-[#16161f] border border-gray-800/40 transition-colors"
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
                      'text-yellow-400 border-yellow-400/30'
                    }>
                      {job.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
