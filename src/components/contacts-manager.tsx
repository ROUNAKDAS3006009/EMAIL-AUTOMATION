"use client";

import type { Contact } from "@prisma/client";
import { LoaderCircle, Search, Trash2, UserPlus } from "lucide-react";
import { useDeferredValue, useState, useTransition } from "react";

import { ContactImporter } from "@/components/contact-importer";

type ContactsManagerProps = {
  initialContacts: Contact[];
};

export function ContactsManager({ initialContacts }: ContactsManagerProps) {
  const [contacts, setContacts] = useState(initialContacts);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("Upload a CSV or add contacts manually.");
  const [draft, setDraft] = useState({
    name: "",
    email: "",
    company: "",
  });
  const [isPending, startTransition] = useTransition();
  const deferredSearch = useDeferredValue(search);
  const filteredContacts = contacts.filter((contact) => {
    const query = deferredSearch.trim().toLowerCase();

    if (!query) {
      return true;
    }

    const dynamicFields =
      typeof contact.dynamicFields === "object" && contact.dynamicFields && !Array.isArray(contact.dynamicFields)
        ? Object.values(contact.dynamicFields).join(" ").toLowerCase()
        : "";

    return (
      (contact.name ?? "").toLowerCase().includes(query) ||
      contact.email.toLowerCase().includes(query) ||
      dynamicFields.includes(query)
    );
  });

  async function removeContact(contactId: string) {
    const response = await fetch(`/api/contacts/${contactId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      return;
    }

    startTransition(() => {
      setContacts((current) => current.filter((contact) => contact.id !== contactId));
    });
  }

  async function addContact() {
    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: draft.name,
        email: draft.email,
        dynamicFields: draft.company.trim() ? { company: draft.company.trim() } : {},
      }),
    });

    const payload = (await response.json()) as { contact?: Contact; error?: string };

    if (!response.ok || !payload.contact) {
      setMessage(payload.error ?? "Unable to save contact.");
      return;
    }

    startTransition(() => {
      setContacts((current) => {
        const withoutDuplicate = current.filter((contact) => contact.id !== payload.contact!.id);
        return [payload.contact!, ...withoutDuplicate];
      });
    });

    setDraft({
      name: "",
      email: "",
      company: "",
    });
    setMessage(`Saved ${payload.contact.email}.`);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <ContactImporter onImported={setContacts} />
        <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                Contact quality
              </p>
              <h2 className="mt-3 text-xl font-semibold text-slate-900">
                Keep one clean list per account and update it by re-uploading the same emails.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
                The importer automatically filters invalid addresses and upserts existing contacts
                by email, so the list stays current without duplicate cleanup work.
              </p>
            </div>
            <div className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm text-emerald-700">
              {message}
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <input
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="Name"
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
            <input
              value={draft.email}
              onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))}
              placeholder="Email"
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
            <input
              value={draft.company}
              onChange={(event) => setDraft((current) => ({ ...current, company: event.target.value }))}
              placeholder="Company"
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={addContact}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Add contact manually
          </button>
        </div>
      </div>

      <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              Active contacts
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">{contacts.length} contacts</h2>
          </div>
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
            <Search className="h-4 w-4" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, or field"
              className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        <div className="mt-5 overflow-hidden rounded-[24px] border border-slate-200/70">
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_110px] gap-4 border-b border-slate-200/70 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <span>Name</span>
            <span>Email</span>
            <span>Action</span>
          </div>
          <div className="divide-y divide-slate-200/70">
            {filteredContacts.map((contact) => (
              <div
                key={contact.id}
                className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_110px] gap-4 px-4 py-4 text-sm text-slate-700"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{contact.name ?? "Unnamed contact"}</p>
                  <p className="mt-1 truncate text-xs uppercase tracking-[0.18em] text-slate-400">
                    {countDynamicFields(contact)} dynamic fields
                  </p>
                </div>
                <p className="truncate">{contact.email}</p>
                <button
                  type="button"
                  onClick={() => removeContact(contact.id)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                  {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Remove
                </button>
              </div>
            ))}
            {filteredContacts.length === 0 ? (
              <div className="px-4 py-10 text-sm text-slate-500">No contacts match this search.</div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function countDynamicFields(contact: Contact) {
  return typeof contact.dynamicFields === "object" && contact.dynamicFields && !Array.isArray(contact.dynamicFields)
    ? Object.keys(contact.dynamicFields).length
    : 0;
}
