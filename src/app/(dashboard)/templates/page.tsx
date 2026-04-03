import { TemplatesManager } from "@/components/templates-manager";
import { requireUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export default async function TemplatesPage() {
  const user = await requireUser();
  const templates = await prisma.template.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Templates
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          Save your best campaign starting points.
        </h1>
      </div>

      <TemplatesManager initialTemplates={templates} />
    </div>
  );
}
