import { BillingManager } from "@/components/billing-manager";
import { requireUser } from "@/lib/current-user";

export default async function BillingPage() {
  const user = await requireUser();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Billing
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          Upgrade when your sending volume grows.
        </h1>
      </div>

      <BillingManager
        user={{
          plan: user.plan,
          monthlyEmailCount: user.monthlyEmailCount,
          stripeCustomerId: user.stripeCustomerId,
        }}
      />
    </div>
  );
}
