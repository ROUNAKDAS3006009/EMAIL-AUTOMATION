import { z } from "zod";

export const uploadContactsSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1),
});

export const contactSchema = z.object({
  name: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().email(),
  dynamicFields: z.record(z.string(), z.string()).optional().default({}),
});

export const templateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8_000),
});

export const sendCampaignSchema = z.object({
  contactIds: z.array(z.string().min(1)).min(1),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8_000),
});

export const stripeCheckoutSchema = z.object({
  plan: z.enum(["PRO", "SCALE"]),
});

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string) {
  return emailPattern.test(email);
}
