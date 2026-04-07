import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getUserUsage, getConnectedAccountCounts } from '@/lib/billing/usage';
import { getPlanLimits } from '@/lib/billing/plans';
import type { PlanTier } from '@/lib/billing/plans';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const usage = await getUserUsage(user.id);
    const counts = await getConnectedAccountCounts(user.id);
    const limits = getPlanLimits(usage.plan as PlanTier);

    return NextResponse.json({
      plan: usage.plan,
      usage: {
        leads: { used: usage.leads.used, limit: usage.leads.limit },
        aiCredits: { used: usage.aiCredits.used, limit: usage.aiCredits.limit },
        waMessages: { used: usage.waMessages.used, limit: usage.waMessages.limit },
        emailSends: { used: usage.emailSends.used, limit: usage.emailSends.limit },
      },
      cycleResetAt: usage.cycleResetAt,
      connectedAccounts: {
        whatsapp: { count: counts.whatsapp, limit: limits.waAccounts },
        email: { count: counts.email, limit: limits.emailAccounts },
      },
    });
  } catch (error) {
    console.error('Usage API error:', error);
    return NextResponse.json({ error: 'Failed to get usage' }, { status: 500 });
  }
}
