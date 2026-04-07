import { createClient } from '@/lib/supabase/server';
import { getPlanLimits, type PlanTier } from './plans';
import type { Profile } from '@/types';

export interface UsageStatus {
  plan: PlanTier;
  leads: { used: number; limit: number; remaining: number };
  aiCredits: { used: number; limit: number; remaining: number };
  waMessages: { used: number; limit: number; remaining: number };
  emailSends: { used: number; limit: number; remaining: number };
  cycleResetAt: string | null;
}

export async function getUserUsage(userId: string): Promise<UsageStatus> {
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('plan, leads_used_this_cycle, ai_credits_used_this_cycle, wa_messages_used_this_cycle, email_sends_used_this_cycle, cycle_reset_at')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    throw new Error('Profile not found');
  }

  const limits = getPlanLimits(profile.plan as PlanTier);

  return {
    plan: profile.plan as PlanTier,
    leads: {
      used: profile.leads_used_this_cycle,
      limit: limits.leads,
      remaining: Math.max(0, limits.leads - profile.leads_used_this_cycle),
    },
    aiCredits: {
      used: profile.ai_credits_used_this_cycle,
      limit: limits.aiCredits,
      remaining: Math.max(0, limits.aiCredits - profile.ai_credits_used_this_cycle),
    },
    waMessages: {
      used: profile.wa_messages_used_this_cycle,
      limit: limits.waMessages,
      remaining: Math.max(0, limits.waMessages - profile.wa_messages_used_this_cycle),
    },
    emailSends: {
      used: profile.email_sends_used_this_cycle,
      limit: limits.emailSends,
      remaining: Math.max(0, limits.emailSends - profile.email_sends_used_this_cycle),
    },
    cycleResetAt: profile.cycle_reset_at,
  };
}

export async function getConnectedAccountCounts(userId: string) {
  const supabase = await createClient();

  const [waResult, emailResult] = await Promise.all([
    supabase.from('wa_sessions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('email_accounts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ]);

  return {
    whatsapp: waResult.count || 0,
    email: emailResult.count || 0,
  };
}
