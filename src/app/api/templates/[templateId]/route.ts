import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { normalizeTemplateField } from "@/lib/personalization";
import { prisma } from "@/lib/prisma";
import { templateSchema } from "@/lib/validation";

type RouteContext = {
  params: Promise<{
    templateId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { templateId } = await context.params;
  const payload = templateSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json({ error: "Invalid template." }, { status: 400 });
  }

  const template = await prisma.template.updateMany({
    where: {
      id: templateId,
      userId: user.id,
    },
    data: {
      name: payload.data.name.trim(),
      subject: normalizeTemplateField(payload.data.subject),
      body: normalizeTemplateField(payload.data.body),
    },
  });

  return NextResponse.json({ updatedCount: template.count });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { templateId } = await context.params;

  const template = await prisma.template.deleteMany({
    where: {
      id: templateId,
      userId: user.id,
    },
  });

  return NextResponse.json({ deletedCount: template.count });
}
