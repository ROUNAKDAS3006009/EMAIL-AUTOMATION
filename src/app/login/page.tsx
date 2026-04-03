import type { ComponentType } from "react";
import { ArrowRight, LockKeyhole, MailCheck, Shield } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LoginButton } from "@/components/login-button";
import { auth } from "@/lib/auth";
import { getRuntimeStatus } from "@/lib/runtime-config";

export default async function LoginPage() {
  const runtimeStatus = getRuntimeStatus();

  if (runtimeStatus.localWorkspaceMode) {
    redirect("/");
  }

  const session = await auth();

  if (session?.user?.id) {
    redirect("/dashboard");
  }

  return (
    <main className="page-shell">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-6 py-10 lg:px-10">
        <div className="grid w-full gap-6 lg:grid-cols-[1fr_440px]">
          <div className="rounded-[36px] border border-white/70 bg-[linear-gradient(160deg,rgba(15,23,42,0.97),rgba(8,47,73,0.96))] p-8 text-white shadow-[0_24px_100px_rgba(15,23,42,0.22)] lg:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-cyan-200/80">
              Instant Campaign Sender
            </p>
            <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight">
              Sign in once, then ship campaigns at full speed.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-200">
              Google sign-in keeps access fast while the dashboard stays private to each account.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              <LoginBenefit icon={LockKeyhole} title="Protected routes" copy="Every dashboard page is session gated." />
              <LoginBenefit icon={MailCheck} title="Multi-user ready" copy="Contacts, templates, and campaigns stay per user." />
              <LoginBenefit icon={Shield} title="Usage aware" copy="Plan checks run before every send." />
            </div>
          </div>

          <div className="rounded-[36px] border border-white/70 bg-white/82 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] lg:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              Secure access
            </p>
            <h2 className="mt-3 text-3xl font-semibold text-slate-900">Continue with Google</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Your Google account creates or reconnects your workspace automatically.
            </p>
            <LoginButton className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(90deg,#0f172a,#0f766e)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95" />
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
            >
              Back to home
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

function LoginBenefit({
  icon: Icon,
  title,
  copy,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  copy: string;
}) {
  return (
    <div className="rounded-[22px] bg-white/8 p-4">
      <Icon className="h-5 w-5 text-amber-300" />
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-slate-300">{copy}</p>
    </div>
  );
}
