export type PlanTier = 'free' | 'starter' | 'growth' | 'agency';

export interface PlanLimits {
  leads: number;
  aiCredits: number;
  waMessages: number;
  emailSends: number;
  waAccounts: number;
  emailAccounts: number;
}

export interface PlanDefinition {
  name: string;
  tier: PlanTier;
  price: number;
  limits: PlanLimits;
  stripePriceId: string | null;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    leads: 50,
    aiCredits: 10,
    waMessages: 0,
    emailSends: 0,
    waAccounts: 0,
    emailAccounts: 0,
  },
  starter: {
    leads: 500,
    aiCredits: 100,
    waMessages: 200,
    emailSends: 500,
    waAccounts: 1,
    emailAccounts: 1,
  },
  growth: {
    leads: 2000,
    aiCredits: 500,
    waMessages: 1000,
    emailSends: 2000,
    waAccounts: 3,
    emailAccounts: 3,
  },
  agency: {
    leads: 10000,
    aiCredits: 2000,
    waMessages: 5000,
    emailSends: 10000,
    waAccounts: 10,
    emailAccounts: 10,
  },
};

export const PLANS: PlanDefinition[] = [
  {
    name: 'Free',
    tier: 'free',
    price: 0,
    limits: PLAN_LIMITS.free,
    stripePriceId: null,
  },
  {
    name: 'Starter',
    tier: 'starter',
    price: 29,
    limits: PLAN_LIMITS.starter,
    stripePriceId: process.env.STRIPE_PRICE_STARTER || null,
  },
  {
    name: 'Growth',
    tier: 'growth',
    price: 79,
    limits: PLAN_LIMITS.growth,
    stripePriceId: process.env.STRIPE_PRICE_GROWTH || null,
  },
  {
    name: 'Agency',
    tier: 'agency',
    price: 199,
    limits: PLAN_LIMITS.agency,
    stripePriceId: process.env.STRIPE_PRICE_AGENCY || null,
  },
];

export function getPlanLimits(tier: PlanTier): PlanLimits {
  return PLAN_LIMITS[tier];
}
