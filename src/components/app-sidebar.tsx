"use client";

import type { Plan } from "@prisma/client";
import {
  CreditCard,
  LayoutDashboard,
  MailCheck,
  NotebookTabs,
  Users2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { LogoutButton } from "@/components/logout-button";
import { PLAN_LIMITS, formatPlanName } from "@/lib/plans";
import { cn, formatNumber } from "@/lib/utils";

type AppSidebarProps = {
  user: {
    name: string | null;
    email: string;
    plan: Plan;
    monthlyEmailCount: number;
  };
};

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/contacts", label: "Contacts", icon: Users2 },
  { href: "/templates", label: "Templates", icon: NotebookTabs },
  { href: "/campaigns", label: "Campaigns", icon: MailCheck },
  { href: "/billing", label: "Billing", icon: CreditCard },
];

export function AppSidebar({ user }: AppSidebarProps) {
  const pathname = usePathname();
  const limit = PLAN_LIMITS[user.plan];
  const usage = Math.min(100, Math.round((user.monthlyEmailCount / limit) * 100));

  return (
    <aside className="border-b border-slate-200/70 bg-white/75 p-5 backdrop-blur-xl lg:min-h-screen lg:border-b-0 lg:border-r">
      <div className="rounded-[28px] bg-[linear-gradient(160deg,rgba(6,78,59,0.95),rgba(15,23,42,0.96))] p-5 text-white shadow-[0_24px_80px_rgba(6,78,59,0.28)]">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-emerald-200/80">
          Instant Campaign Sender
        </p>
        <h1 className="mt-3 text-2xl font-semibold leading-tight">
          Launch polished campaigns in one fast pass.
        </h1>
      </div>

      <div className="mt-5 rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <p className="text-sm font-semibold text-slate-900">{user.name ?? "Campaign operator"}</p>
        <p className="mt-1 text-sm text-slate-500">{user.email}</p>
        <div className="mt-4 flex items-center justify-between text-xs uppercase tracking-[0.22em] text-slate-500">
          <span>{formatPlanName(user.plan)} plan</span>
          <span>{formatNumber(limit)} cap</span>
        </div>
        <div className="mt-3 h-2.5 rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#14b8a6,#f59e0b)]"
            style={{ width: `${usage}%` }}
          />
        </div>
        <p className="mt-3 text-sm text-slate-600">
          {formatNumber(user.monthlyEmailCount)} / {formatNumber(limit)} emails used this month
        </p>
      </div>

      <nav className="mt-5 flex flex-wrap gap-2 lg:flex-col">
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition",
                active
                  ? "bg-slate-900 text-white shadow-lg"
                  : "bg-white/75 text-slate-600 hover:bg-white hover:text-slate-900",
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <LogoutButton className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50" />
    </aside>
  );
}
