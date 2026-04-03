import { Resend } from "resend";

let resendClient: Resend | null = null;

export function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  resendClient ??= new Resend(apiKey);
  return resendClient;
}

export const resendFromEmail =
  process.env.RESEND_FROM_EMAIL ?? "Instant Campaign Sender <onboarding@resend.dev>";
