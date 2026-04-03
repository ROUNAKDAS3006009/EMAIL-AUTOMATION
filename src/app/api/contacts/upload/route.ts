import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isValidEmail, uploadContactsSchema } from "@/lib/validation";

type UploadRow = Record<string, unknown>;

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const payload = uploadContactsSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json({ error: "Invalid CSV payload." }, { status: 400 });
  }

  const preparedContacts = new Map<
    string,
    { email: string; name: string | null; dynamicFields: Record<string, string> | null }
  >();
  let invalidCount = 0;

  for (const row of payload.data.rows) {
    const candidate = prepareContact(row);

    if (!candidate) {
      invalidCount += 1;
      continue;
    }

    preparedContacts.set(candidate.email, candidate);
  }

  if (preparedContacts.size > 0) {
    await prisma.$transaction(
      [...preparedContacts.values()].map((contact) =>
        prisma.contact.upsert({
          where: {
            userId_email: {
              userId: user.id,
              email: contact.email,
            },
          },
          update: {
            name: contact.name,
            dynamicFields: contact.dynamicFields ?? undefined,
          },
          create: {
            userId: user.id,
            email: contact.email,
            name: contact.name,
            dynamicFields: contact.dynamicFields ?? undefined,
          },
        }),
      ),
    );
  }

  const contacts = await prisma.contact.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    importedCount: preparedContacts.size,
    invalidCount,
    contacts,
  });
}

function prepareContact(row: UploadRow) {
  const entries = Object.entries(row);
  const emailEntry =
    findEntry(entries, ["email", "email address", "work email", "business email"]) ?? null;

  const rawEmail = String(emailEntry?.[1] ?? "")
    .trim()
    .toLowerCase();

  if (!rawEmail || !isValidEmail(rawEmail)) {
    return null;
  }

  const nameEntry =
    findEntry(entries, ["name", "full name", "first name", "contact name"]) ?? null;
  const name = String(nameEntry?.[1] ?? "").trim() || null;
  const dynamicFields = Object.fromEntries(
    entries
      .filter(([key]) => key !== emailEntry?.[0] && key !== nameEntry?.[0])
      .map(([key, value]) => [normalizeHeader(key), String(value ?? "").trim()])
      .filter(([, value]) => Boolean(value)),
  );

  return {
    email: rawEmail,
    name,
    dynamicFields: Object.keys(dynamicFields).length > 0 ? dynamicFields : null,
  };
}

function findEntry(entries: [string, unknown][], headers: string[]) {
  const loweredHeaders = headers.map((header) => header.toLowerCase());
  return entries.find(([key]) => loweredHeaders.includes(key.trim().toLowerCase()));
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}
