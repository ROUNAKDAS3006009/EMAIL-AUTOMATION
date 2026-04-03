export type DefaultTemplate = {
  id: string;
  name: string;
  subject: string;
  body: string;
};

export const defaultTemplates: DefaultTemplate[] = [
  {
    id: "welcome-email",
    name: "Welcome Email",
    subject: "Welcome aboard, {{name}}",
    body:
      "Hi {{name}},\n\nWelcome to our list. We're excited to have you here.\n\nYou'll hear from us with practical updates, new releases, and high-signal ideas you can use right away.\n\nSee you soon,\nThe Instant Campaign Sender team",
  },
  {
    id: "offer-campaign",
    name: "Offer Campaign",
    subject: "{{name}}, your limited-time offer is live",
    body:
      "Hi {{name}},\n\nWe created something special for you.\n\nUse this email as your fast lane to the latest offer, tailored to {{company}} and ready to unlock today.\n\nReply if you want the details.\n\nBest,\nSales Team",
  },
  {
    id: "business-outreach",
    name: "Business Outreach",
    subject: "Quick idea for {{company}}",
    body:
      "Hi {{name}},\n\nI spent a little time looking at {{company}} and noticed a few quick wins we could help with.\n\nIf you're open to it, I can send a short breakdown with no fluff.\n\nWould you like me to share it?\n\nThanks,\n{{sender_name}}",
  },
];
