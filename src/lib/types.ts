// ===========================
// TYPES
// ===========================

export type SenderMode = 'manual' | 'auto';
export type OutreachStatus = 'pending' | 'sent' | 'skipped' | 'nowa';

export interface SendProgress {
  status: 'idle' | 'running' | 'paused' | 'completed' | 'stopped' | 'failed';
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  currentLeadName: string;
  eta: string;
  error?: string;
}

export interface ScrapedBusiness {
  name: string;
  address: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  category: string;
  latitude: number | null;
  longitude: number | null;
  googleMapsUrl: string;
  placeId: string;
  openingHours: string;
}

export interface Job {
  id: string;
  query: string;
  location: string;
  status: 'pending' | 'scraping' | 'completed' | 'failed';
  total_results: number;
  max_leads?: number;
  created_at: string;
  completed_at: string | null;
}

export interface Lead {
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
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string;
  place_id: string;
  opening_hours: string;
  scraped_at: string;
  outreach_status?: OutreachStatus;
  has_whatsapp?: boolean | null;
  message_sent_at?: string | null;
}

// ===========================
// SAAS TYPES & ENUMS
// ===========================

export type PlanTier = 'free' | 'starter' | 'growth' | 'agency';
export type JobStatus = 'pending' | 'scraping' | 'completed' | 'failed';
export type LeadCleanStatus = 'raw' | 'cleaned' | 'flagged' | 'removed';
export type LeadPriority = 'high' | 'standard' | 'low';
export type WaOutreachStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped' | 'no_wa';
export type EmailOutreachStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'replied' | 'bounced' | 'failed' | 'skipped';
export type CampaignStatus = 'draft' | 'sending' | 'paused' | 'completed';
export type WaSessionStatus = 'disconnected' | 'connecting' | 'connected' | 'qr_ready';
export type AiOperationType = 'clean' | 'research' | 'craft_single' | 'craft_bulk';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled';

export interface PlanLimits {
  leads: number;
  aiCredits: number;
  waMessages: number;
  emailSends: number;
  waAccounts: number;
  emailAccounts: number;
}

export interface UsageInfo {
  used: number;
  limit: number;
}

export interface PlanUsage {
  plan: PlanTier;
  usage: {
    leads: UsageInfo;
    aiCredits: UsageInfo;
    waMessages: UsageInfo;
    emailSends: UsageInfo;
  };
  cycleResetAt: string | null;
  connectedAccounts: {
    whatsapp: UsageInfo;
    email: UsageInfo;
  };
}
