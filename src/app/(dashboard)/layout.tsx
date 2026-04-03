import { AppSidebar } from "@/components/app-sidebar";
import { requireUser } from "@/lib/current-user";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="page-shell lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
      <AppSidebar
        user={{
          name: user.name,
          email: user.email,
          plan: user.plan,
          monthlyEmailCount: user.monthlyEmailCount,
        }}
      />
      <main className="px-6 py-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
