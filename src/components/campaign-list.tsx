import type { Campaign } from "@prisma/client";
import { CheckCircle2, CircleAlert } from "lucide-react";

import { compactDate } from "@/lib/utils";

type CampaignListProps = {
  campaigns: Campaign[];
};

export function CampaignList({ campaigns }: CampaignListProps) {
  if (campaigns.length === 0) {
    return (
      <div className="rounded-[28px] border border-white/70 bg-white/80 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <p className="text-sm text-slate-500">
          No campaigns yet. Your first send will appear here with sent and failed totals.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-white/70 bg-white/80 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
      <div className="grid grid-cols-[minmax(0,1.8fr)_110px_110px_140px] gap-4 border-b border-slate-200/70 px-5 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        <span>Campaign</span>
        <span>Sent</span>
        <span>Failed</span>
        <span>Date</span>
      </div>
      <div className="divide-y divide-slate-200/70">
        {campaigns.map((campaign) => (
          <div
            key={campaign.id}
            className="grid grid-cols-[minmax(0,1.8fr)_110px_110px_140px] gap-4 px-5 py-4 text-sm text-slate-700"
          >
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-900">{campaign.subject}</p>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{campaign.body}</p>
            </div>
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>{campaign.sentCount}</span>
            </div>
            <div className="flex items-center gap-2 text-amber-700">
              <CircleAlert className="h-4 w-4" />
              <span>{campaign.failedCount}</span>
            </div>
            <div className="text-slate-500">{compactDate(campaign.createdAt)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
