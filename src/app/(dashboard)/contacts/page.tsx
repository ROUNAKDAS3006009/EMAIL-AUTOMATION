import { ContactsManager } from "@/components/contacts-manager";
import { requireUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export default async function ContactsPage() {
  const user = await requireUser();
  const contacts = await prisma.contact.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Contacts
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          Import once, keep the list clean.
        </h1>
      </div>

      <ContactsManager initialContacts={contacts} />
    </div>
  );
}
