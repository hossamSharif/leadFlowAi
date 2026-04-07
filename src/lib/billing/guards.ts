import { NextResponse } from 'next/server';
import { getUserUsage } from './usage';
import { getPlanLimits, type PlanTier } from './plans';
import { getConnectedAccountCounts } from './usage';

interface GuardResult {
  allowed: boolean;
  response?: NextResponse;
}

function limitExceededResponse(resource: string, used: number, limit: number): NextResponse {
  return NextResponse.json(
    {
      error: `Monthly ${resource} limit reached (${used}/${limit})`,
      code: 'PLAN_LIMIT_EXCEEDED',
      used,
      limit,
      upgrade: true,
    },
    { status: 403 }
  );
}

export async function checkLeadLimit(userId: string, requestedCount: number): Promise<GuardResult> {
  const usage = await getUserUsage(userId);
  if (usage.leads.used + requestedCount > usage.leads.limit) {
    return { allowed: false, response: limitExceededResponse('lead', usage.leads.used, usage.leads.limit) };
  }
  return { allowed: true };
}

export async function checkAiCreditLimit(userId: string, creditsNeeded: number = 1): Promise<GuardResult> {
  const usage = await getUserUsage(userId);
  if (usage.aiCredits.used + creditsNeeded > usage.aiCredits.limit) {
    return { allowed: false, response: limitExceededResponse('AI credit', usage.aiCredits.used, usage.aiCredits.limit) };
  }
  return { allowed: true };
}

export async function checkWaMessageLimit(userId: string, messagesNeeded: number = 1): Promise<GuardResult> {
  const usage = await getUserUsage(userId);
  if (usage.waMessages.used + messagesNeeded > usage.waMessages.limit) {
    return { allowed: false, response: limitExceededResponse('WhatsApp message', usage.waMessages.used, usage.waMessages.limit) };
  }
  return { allowed: true };
}

export async function checkEmailSendLimit(userId: string, sendsNeeded: number = 1): Promise<GuardResult> {
  const usage = await getUserUsage(userId);
  if (usage.emailSends.used + sendsNeeded > usage.emailSends.limit) {
    return { allowed: false, response: limitExceededResponse('email send', usage.emailSends.used, usage.emailSends.limit) };
  }
  return { allowed: true };
}

export async function checkAccountLimit(userId: string, accountType: 'whatsapp' | 'email'): Promise<GuardResult> {
  const usage = await getUserUsage(userId);
  const limits = getPlanLimits(usage.plan);
  const counts = await getConnectedAccountCounts(userId);

  const current = accountType === 'whatsapp' ? counts.whatsapp : counts.email;
  const limit = accountType === 'whatsapp' ? limits.waAccounts : limits.emailAccounts;

  if (current >= limit) {
    return {
      allowed: false,
      response: NextResponse.json(
        {
          error: `${accountType === 'whatsapp' ? 'WhatsApp' : 'Email'} account limit reached (${current}/${limit})`,
          code: 'ACCOUNT_LIMIT_EXCEEDED',
          used: current,
          limit,
          upgrade: true,
        },
        { status: 403 }
      ),
    };
  }
  return { allowed: true };
}
