import type { Plan } from "@prisma/client";

export const PLAN_LIMITS: Record<Plan, number> = {
  FREE: 100,
  PRO: 5_000,
  SCALE: 25_000,
};

export const STRIPE_LOOKUP_KEYS: Record<Exclude<Plan, "FREE">, string> = {
  PRO: "instant-campaign-sender-pro",
  SCALE: "instant-campaign-sender-scale",
};

export const PLAN_DETAILS: Record<
  Plan,
  { name: string; headline: string; price: string; description: string }
> = {
  FREE: {
    name: "Free",
    headline: "Fast testing lane",
    price: "$0",
    description: "100 emails each month for quick launches and light outreach.",
  },
  PRO: {
    name: "Pro",
    headline: "Growth engine",
    price: "$29",
    description: "5,000 emails each month for teams running real campaign volume.",
  },
  SCALE: {
    name: "Scale",
    headline: "High-volume sending",
    price: "$99",
    description: "25,000 emails each month for heavy outreach and repeat sends.",
  },
};

export function formatPlanName(plan: Plan | string) {
  return plan.charAt(0) + plan.slice(1).toLowerCase();
}
