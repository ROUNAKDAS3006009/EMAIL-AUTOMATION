"use client";

import type { Plan } from "@prisma/client";
import { ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import { useTransition } from "react";

import { PLAN_DETAILS, PLAN_LIMITS } from "@/lib/plans";
import { formatNumber } from "@/lib/utils";

type BillingManagerProps = {
  user: {
    plan: Plan;
    monthlyEmailCount: number;
    stripeCustomerId: string | null;
  };
};

export function BillingManager({ user }: BillingManagerProps) {
  const [isPending, startTransition] = useTransition();

  function openCheckout(plan: "PRO" | "SCALE") {
    startTransition(async () => {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ plan }),
      });

      const payload = (await response.json()) as { url?: string; error?: string };

      if (payload.url) {
        window.location.href = payload.url;
      }
    });
  }

  function openPortal() {
    startTransition(async () => {
      const response = await fetch("/api/stripe/portal", {
        method: "POST",
      });
      const payload = (await response.json()) as { url?: string };

      if (payload.url) {
        window.location.href = payload.url;
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[28px] border border-white/70 bg-[linear-gradient(160deg,rgba(15,23,42,0.95),rgba(8,47,73,0.94))] p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/80">
          Billing status
        </p>
        <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-3xl font-semibold">{PLAN_DETAILS[user.plan].name} plan</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200">
              You have used {formatNumber(user.monthlyEmailCount)} of{" "}
              {formatNumber(PLAN_LIMITS[user.plan])} monthly emails. Stripe handles upgrades,
              downgrades, and subscription management.
            </p>
          </div>
          {user.plan !== "FREE" || user.stripeCustomerId ? (
            <button
              type="button"
              onClick={openPortal}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-medium text-slate-900 transition hover:bg-slate-100"
            >
              {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Manage billing
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {(["FREE", "PRO", "SCALE"] as const).map((plan) => {
          const isCurrent = user.plan === plan;
          const isPaid = plan !== "FREE";
          const details = PLAN_DETAILS[plan];

          return (
            <div
              key={plan}
              className={`rounded-[28px] border p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] ${
                isCurrent
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-white/70 bg-white/80 text-slate-900"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.24em] opacity-70">
                {details.headline}
              </p>
              <h3 className="mt-4 text-2xl font-semibold">{details.name}</h3>
              <p className="mt-3 text-4xl font-semibold">{details.price}</p>
              <p className="mt-3 text-sm leading-7 opacity-80">{details.description}</p>
              <p className="mt-5 text-sm font-medium">
                {formatNumber(PLAN_LIMITS[plan])} emails / month
              </p>

              <div className="mt-6">
                {isCurrent ? (
                  <div className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-medium">
                    Current plan
                  </div>
                ) : isPaid ? (
                  <button
                    type="button"
                    onClick={() => openCheckout(plan)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
                  >
                    {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    Choose {details.name}
                  </button>
                ) : (
                  <div className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600">
                    Free plan stays available
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
