// Single source of truth for plan tiers, limits, and Stripe price IDs.
// The brief defines three tiers: Free, Pro, Agency.

export type PlanTier = "free" | "pro" | "agency";

export interface Plan {
  id: PlanTier;
  name: string;
  priceLabel: string;
  // null = unlimited
  monthlyFlyerLimit: number | null;
  watermark: boolean;
  multiStore: boolean;
  teamAccess: boolean;
  bulkGeneration: boolean;
  templates: "limited" | "premium" | "all";
  // Set these in your Stripe dashboard, then put the IDs in env vars.
  stripePriceId: string | null;
}

export const PLANS: Record<PlanTier, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceLabel: "PKR 0",
    monthlyFlyerLimit: 5,
    watermark: true,
    multiStore: false,
    teamAccess: false,
    bulkGeneration: false,
    templates: "limited",
    stripePriceId: null,
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceLabel: "PKR 1,500 / mo",
    monthlyFlyerLimit: null,
    watermark: false,
    multiStore: false,
    teamAccess: false,
    bulkGeneration: false,
    templates: "premium",
    stripePriceId: process.env.STRIPE_PRICE_PRO ?? null,
  },
  agency: {
    id: "agency",
    name: "Agency",
    priceLabel: "PKR 4,500 / mo",
    monthlyFlyerLimit: null,
    watermark: false,
    multiStore: true,
    teamAccess: true,
    bulkGeneration: true,
    templates: "all",
    stripePriceId: process.env.STRIPE_PRICE_AGENCY ?? null,
  },
};

export function planFromPriceId(priceId: string): PlanTier | null {
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_AGENCY) return "agency";
  return null;
}
