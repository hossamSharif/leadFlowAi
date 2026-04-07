// Database types matching Supabase schema

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: 'free' | 'starter' | 'growth' | 'agency';
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: 'active' | 'trialing' | 'past_due' | 'canceled';
  current_period_end: string | null;
  leads_used_this_cycle: number;
  ai_credits_used_this_cycle: number;
  wa_messages_used_this_cycle: number;
  email_sends_used_this_cycle: number;
  cycle_reset_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScrapeJob {
  id: string;
  user_id: string;
  query: string;
  location: string;
  max_leads: number;
  status: 'pending' | 'scraping' | 'completed' | 'failed';
  total_results: number;
  progress: number;
  progress_status: string;
  error_message: string | null;
  apify_run_id: string | null;
  apify_dataset_id: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Lead {
  id: string;
  user_id: string;
  scrape_job_id: string;
  // Raw scraped data
  name: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  rating: number | null;
  review_count: number | null;
  category: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
  place_id: string | null;
  opening_hours: Record<string, unknown> | null;
  // AI Cleaning Fields
  clean_status: 'raw' | 'cleaned' | 'flagged' | 'removed';
  priority: 'high' | 'standard' | 'low';
  phone_formatted: string | null;
  email_valid: boolean | null;
  is_duplicate: boolean;
  clean_changes: Record<string, unknown> | null;
  // AI Research Fields
  research_summary: string | null;
  research_strengths: string[] | null;
  research_pain_points: string[] | null;
  research_decision_maker: string | null;
  research_quality_score: number | null;
  research_completed_at: string | null;
  // Crafted Messages
  wa_message: string | null;
  email_subject: string | null;
  email_body: string | null;
  message_crafted_at: string | null;
  // WhatsApp Outreach
  has_whatsapp: boolean | null;
  wa_outreach_status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped' | 'no_wa';
  wa_sent_at: string | null;
  // Email Outreach
  email_outreach_status: 'pending' | 'sent' | 'delivered' | 'opened' | 'replied' | 'bounced' | 'failed' | 'skipped';
  email_sent_at: string | null;
  email_campaign_id: string | null;
  // Timestamps
  scraped_at: string;
}

export interface WaSession {
  id: string;
  user_id: string;
  phone_number: string | null;
  status: 'disconnected' | 'connecting' | 'connected' | 'qr_ready';
  auth_state: Record<string, unknown> | null;
  daily_send_count: number;
  daily_send_date: string | null;
  last_active_at: string | null;
  created_at: string;
}

export interface EmailAccount {
  id: string;
  user_id: string;
  name: string;
  from_email: string;
  api_key_encrypted: string;
  verified: boolean;
  daily_send_count: number;
  daily_send_date: string | null;
  created_at: string;
}

export interface EmailCampaign {
  id: string;
  user_id: string;
  email_account_id: string;
  scrape_job_id: string;
  name: string;
  subject_template: string | null;
  body_template: string | null;
  status: 'draft' | 'sending' | 'paused' | 'completed';
  send_speed: number;
  daily_limit: number;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  opened_count: number;
  replied_count: number;
  bounced_count: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface AiOperation {
  id: string;
  user_id: string;
  operation_type: 'clean' | 'research' | 'craft_single' | 'craft_bulk';
  model: string;
  input_tokens: number;
  output_tokens: number;
  leads_processed: number;
  scrape_job_id: string | null;
  lead_id: string | null;
  created_at: string;
}

export interface StripeEvent {
  event_id: string;
  event_type: string;
  processed_at: string;
}
