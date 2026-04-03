import { CampaignList } from "@/components/campaign-list";
import { requireUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export default async function CampaignsPage() {
  const user = await requireUser();
  const campaigns = await prisma.campaign.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Campaigns
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          See every send and how it landed.
        </h1>
      </div>

      <CampaignList campaigns={campaigns} />
    </div>
  );
}
