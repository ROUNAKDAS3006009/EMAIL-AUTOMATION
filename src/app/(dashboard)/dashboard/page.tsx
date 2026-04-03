import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/current-user";
import { DashboardComposer } from "@/components/dashboard-composer";

export default async function DashboardPage() {
  const user = await requireUser();
  const [contacts, templates, campaigns] = await Promise.all([
    prisma.contact.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.template.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.campaign.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Campaign command center
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          Launch a campaign in one clean motion.
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
          Upload contacts, choose a template, edit live, preview personalization, and send from
          this screen without bouncing around the app.
        </p>
      </div>

      <DashboardComposer
        initialContacts={contacts}
        initialTemplates={templates}
        initialCampaigns={campaigns}
        user={{
          name: user.name,
          plan: user.plan,
          monthlyEmailCount: user.monthlyEmailCount,
        }}
      />
    </div>
  );
}
