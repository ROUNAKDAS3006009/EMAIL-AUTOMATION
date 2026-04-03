import { redirect } from "next/navigation";

import { LocalWorkspace } from "@/components/local-workspace";
import { auth } from "@/lib/auth";
import { getRuntimeStatus } from "@/lib/runtime-config";

export default async function Home() {
  const runtimeStatus = getRuntimeStatus();

  if (runtimeStatus.localWorkspaceMode) {
    return <LocalWorkspace runtimeStatus={runtimeStatus} />;
  }

  const session = await auth();

  if (session?.user?.id) {
    redirect("/dashboard");
  }

  redirect("/login");
}
