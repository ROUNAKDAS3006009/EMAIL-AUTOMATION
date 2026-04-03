import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { normalizeTemplateField } from "@/lib/personalization";
import { prisma } from "@/lib/prisma";
import { templateSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const templates = await prisma.template.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ templates });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const payload = templateSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json({ error: "Invalid template." }, { status: 400 });
  }

  const template = await prisma.template.create({
    data: {
      userId: user.id,
      name: payload.data.name.trim(),
      subject: normalizeTemplateField(payload.data.subject),
      body: normalizeTemplateField(payload.data.body),
    },
  });

  return NextResponse.json({ template }, { status: 201 });
}
