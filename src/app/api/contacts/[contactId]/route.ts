import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    contactId: string;
  }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { contactId } = await context.params;

  const deleted = await prisma.contact.deleteMany({
    where: {
      id: contactId,
      userId: user.id,
    },
  });

  return NextResponse.json({ deletedCount: deleted.count });
}
