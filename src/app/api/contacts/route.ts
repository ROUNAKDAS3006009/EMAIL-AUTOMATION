import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const payload = contactSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json({ error: "Invalid contact details." }, { status: 400 });
  }

  const contact = await prisma.contact.upsert({
    where: {
      userId_email: {
        userId: user.id,
        email: payload.data.email.toLowerCase(),
      },
    },
    update: {
      name: payload.data.name.trim() || null,
      dynamicFields:
        Object.keys(payload.data.dynamicFields).length > 0
          ? payload.data.dynamicFields
          : undefined,
    },
    create: {
      userId: user.id,
      email: payload.data.email.toLowerCase(),
      name: payload.data.name.trim() || null,
      dynamicFields:
        Object.keys(payload.data.dynamicFields).length > 0
          ? payload.data.dynamicFields
          : undefined,
    },
  });

  return NextResponse.json({ contact }, { status: 201 });
}
