"use client";

import type { Campaign, Contact, Plan, Template } from "@prisma/client";
import {
  CheckCircle2,
  Eye,
  LoaderCircle,
  MailCheck,
  Rocket,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ContactImporter } from "@/components/contact-importer";
import { defaultTemplates } from "@/lib/default-templates";
import { listTemplateVariables, personalizeText } from "@/lib/personalization";
import { PLAN_LIMITS, formatPlanName } from "@/lib/plans";
import { compactDate, formatNumber } from "@/lib/utils";

type DashboardComposerProps = {
  initialContacts: Contact[];
  initialTemplates: Template[];
  initialCampaigns: Campaign[];
  user: {
    name: string | null;
    plan: Plan;
    monthlyEmailCount: number;
  };
};

type StreamStatus = {
  contactId: string;
  email: string;
  name: string | null;
  status: "sent" | "failed";
  message?: string;
};

type SendProgress = {
  sending: boolean;
  processed: number;
  total: number;
  sentCount: number;
  failedCount: number;
  statuses: StreamStatus[];
  error?: string;
};

const blankTemplate = {
  id: "blank-canvas",
  name: "Blank canvas",
  subject: "",
  body: "",
};

export function DashboardComposer({
  initialContacts,
  initialTemplates,
  initialCampaigns,
  user,
}: DashboardComposerProps) {
  const router = useRouter();
  const [contacts, setContacts] = useState(initialContacts);
  const [templates] = useState(initialTemplates);
  const [activeTemplateKey, setActiveTemplateKey] = useState(`default:${defaultTemplates[0]?.id ?? blankTemplate.id}`);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(
    initialContacts.map((contact) => contact.id),
  );
  const [previewContactId, setPreviewContactId] = useState<string | null>(initialContacts[0]?.id ?? null);
  const [subject, setSubject] = useState(defaultTemplates[0]?.subject ?? "");
  const [body, setBody] = useState(defaultTemplates[0]?.body ?? "");
  const [sendProgress, setSendProgress] = useState<SendProgress>({
    sending: false,
    processed: 0,
    total: 0,
    sentCount: 0,
    failedCount: 0,
    statuses: [],
  });
  const [notice, setNotice] = useState("Choose a template, shape the copy, and send when it feels right.");
  const [, startTransition] = useTransition();

  const activePreviewContact =
    contacts.find((contact) => contact.id === previewContactId) ?? contacts[0] ?? null;
  const resolvedPreviewContactId = activePreviewContact?.id ?? null;
  const personalizedSubject = activePreviewContact
    ? personalizeText(subject, activePreviewContact, {
        sender_name: user.name ?? "The Instant Campaign Sender team",
      })
    : subject;
  const personalizedBody = activePreviewContact
    ? personalizeText(body, activePreviewContact, {
        sender_name: user.name ?? "The Instant Campaign Sender team",
      })
    : body;
  const totalCap = PLAN_LIMITS[user.plan];
  const projectedUsage = user.monthlyEmailCount + selectedContactIds.length;
  const variables = listTemplateVariables(subject, body);
  const progressPercent =
    sendProgress.total > 0 ? Math.round((sendProgress.processed / sendProgress.total) * 100) : 0;

  function applyTemplateFromKey(nextKey: string) {
    setActiveTemplateKey(nextKey);

    if (nextKey === "blank") {
      setSubject("");
      setBody("");
      return;
    }

    if (nextKey.startsWith("default:")) {
      const templateId = nextKey.replace("default:", "");
      const template = defaultTemplates.find((item) => item.id === templateId);

      if (template) {
        setSubject(template.subject);
        setBody(template.body);
      }

      return;
    }

    const templateId = nextKey.replace("saved:", "");
    const template = templates.find((item) => item.id === templateId);

    if (template) {
      setSubject(template.subject);
      setBody(template.body);
    }
  }

  function toggleContact(contactId: string) {
    setSelectedContactIds((current) =>
      current.includes(contactId)
        ? current.filter((id) => id !== contactId)
        : [...current, contactId],
    );
  }

  async function sendCampaign() {
    setNotice("");
    setSendProgress({
      sending: true,
      processed: 0,
      total: selectedContactIds.length,
      sentCount: 0,
      failedCount: 0,
      statuses: [],
    });

    const response = await fetch("/api/send-emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contactIds: selectedContactIds,
        subject,
        body,
      }),
    });

    if (!response.ok || !response.body) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setSendProgress((current) => ({
        ...current,
        sending: false,
        error: payload?.error ?? "Campaign failed before sending started.",
      }));
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }

        const event = JSON.parse(line) as {
          type: "start" | "progress" | "done" | "error";
          processed?: number;
          total?: number;
          sentCount?: number;
          failedCount?: number;
          batchStatuses?: StreamStatus[];
          statuses?: StreamStatus[];
          message?: string;
        };

        if (event.type === "progress") {
          setSendProgress((current) => ({
            ...current,
            processed: event.processed ?? current.processed,
            total: event.total ?? current.total,
            sentCount: event.sentCount ?? current.sentCount,
            failedCount: event.failedCount ?? current.failedCount,
            statuses: [...current.statuses, ...(event.batchStatuses ?? [])],
          }));
        }

        if (event.type === "done") {
          setSendProgress((current) => ({
            ...current,
            sending: false,
            processed: event.total ?? current.processed,
            total: event.total ?? current.total,
            sentCount: event.sentCount ?? current.sentCount,
            failedCount: event.failedCount ?? current.failedCount,
            statuses: event.statuses ?? current.statuses,
          }));
          setNotice("Campaign finished. Your campaign history and usage meter are refreshing.");
          startTransition(() => router.refresh());
        }

        if (event.type === "error") {
          setSendProgress((current) => ({
            ...current,
            sending: false,
            error: event.message ?? "Campaign failed while sending.",
            statuses: event.statuses ?? current.statuses,
            sentCount: event.sentCount ?? current.sentCount,
            failedCount: event.failedCount ?? current.failedCount,
          }));
        }
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 2xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
            <ContactImporter
              compact
              onImported={(nextContacts) => {
                setContacts(nextContacts);
                setSelectedContactIds(nextContacts.map((contact) => contact.id));
                setPreviewContactId(nextContacts[0]?.id ?? null);
              }}
            />
            <div className="rounded-[24px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                    Live send window
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-slate-900">
                    {selectedContactIds.length} recipients selected
                  </h2>
                </div>
                <Link
                  href="/contacts"
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                  Manage contacts
                </Link>
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Plan: {formatPlanName(user.plan)}. Projected usage after this send:{" "}
                {formatNumber(projectedUsage)} / {formatNumber(totalCap)}.
              </p>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Step 1
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">Choose your starting template</h2>
              </div>
              <Link
                href="/templates"
                className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                Open template library
              </Link>
            </div>
            <div className="mt-5 grid gap-3 xl:grid-cols-2">
              <TemplateCard
                active={activeTemplateKey === "blank"}
                title={blankTemplate.name}
                description="Start from a blank subject and body."
                onClick={() => applyTemplateFromKey("blank")}
              />
              {defaultTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  active={activeTemplateKey === `default:${template.id}`}
                  title={template.name}
                  description={template.subject}
                  onClick={() => applyTemplateFromKey(`default:${template.id}`)}
                />
              ))}
              {templates.map((template) => (
                <TemplateCard
                  key={template.id}
                  active={activeTemplateKey === `saved:${template.id}`}
                  title={template.name}
                  description={template.subject}
                  onClick={() => applyTemplateFromKey(`saved:${template.id}`)}
                />
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Step 2
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  Edit inline, no extra save flow
                </h2>
              </div>
              <div className="rounded-full bg-amber-50 px-3 py-1.5 text-sm text-amber-700">
                Draft state updates as you type
              </div>
            </div>
            <div className="mt-6 grid gap-5">
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Subject
                <input
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Your campaign subject"
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Body
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder={"Hi {{name}},\n\nWrite your email body here."}
                  rows={13}
                  className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4 text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {variables.length > 0 ? (
                variables.map((variable) => (
                  <span
                    key={variable}
                    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-slate-600"
                  >
                    {`{{${variable}}}`}
                  </span>
                ))
              ) : (
                <span className="text-sm text-slate-500">
                  Add placeholders like <code>{"{{name}}"}</code> or <code>{"{{company}}"}</code>.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(15,23,42,0.97),rgba(15,23,42,0.92))] p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.18)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/80">
                  Step 3
                </p>
                <h2 className="mt-2 text-2xl font-semibold">Live personalization preview</h2>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white/80">
                <Eye className="h-4 w-4" />
                Click any contact to preview
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {contacts.map((contact) => {
                const active = resolvedPreviewContactId === contact.id;
                const selected = selectedContactIds.includes(contact.id);

                return (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => setPreviewContactId(contact.id)}
                    className={`rounded-full px-3 py-2 text-sm transition ${
                      active
                        ? "bg-white text-slate-900"
                        : selected
                          ? "bg-white/10 text-white hover:bg-white/20"
                          : "bg-white/5 text-white/60 hover:bg-white/10"
                    }`}
                  >
                    {contact.name ?? contact.email}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-[24px] bg-white p-5 text-slate-900">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Personalized output
              </div>
              <p className="mt-5 text-sm font-semibold text-slate-500">Subject</p>
              <p className="mt-2 text-lg font-semibold">{personalizedSubject || "No subject yet"}</p>
              <p className="mt-5 text-sm font-semibold text-slate-500">Body</p>
              <div className="mt-2 whitespace-pre-wrap rounded-[20px] bg-slate-50 p-4 text-sm leading-7 text-slate-700">
                {personalizedBody || "No body yet"}
              </div>
              {activePreviewContact ? (
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                    <UserRound className="h-3.5 w-3.5" />
                    {activePreviewContact.email}
                  </span>
                  {renderDynamicFieldBadges(activePreviewContact)}
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Step 4
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">Master send</h2>
              </div>
              <button
                type="button"
                disabled={
                  sendProgress.sending ||
                  selectedContactIds.length === 0 ||
                  !subject.trim() ||
                  !body.trim()
                }
                onClick={sendCampaign}
                className="inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(90deg,#0f172a,#0f766e)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sendProgress.sending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="h-4 w-4" />
                )}
                <span>Send Campaign</span>
              </button>
            </div>

            <div className="mt-5 rounded-[24px] bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Progress</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="mt-3 h-2.5 rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#14b8a6,#f59e0b)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <ProgressTile label="Processed" value={`${sendProgress.processed}/${sendProgress.total || selectedContactIds.length}`} />
                <ProgressTile label="Sent" value={String(sendProgress.sentCount)} />
                <ProgressTile label="Failed" value={String(sendProgress.failedCount)} />
              </div>
              <p className="mt-4 text-sm text-slate-500">{notice}</p>
              {sendProgress.error ? (
                <p className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {sendProgress.error}
                </p>
              ) : null}
            </div>

            <div className="mt-5 space-y-3">
              {sendProgress.statuses.slice(-6).map((status, index) => (
                <div
                  key={`${status.contactId}-${index}`}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/70 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{status.name ?? status.email}</p>
                    <p className="truncate text-slate-500">{status.email}</p>
                  </div>
                  <div
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                      status.status === "sent"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {status.status}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Recent activity
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  Latest campaign history
                </h2>
              </div>
              <Link
                href="/campaigns"
                className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                View all
              </Link>
            </div>
            <div className="mt-5 space-y-3">
              {initialCampaigns.length === 0 ? (
                <div className="rounded-[20px] bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  No campaigns yet.
                </div>
              ) : (
                initialCampaigns.slice(0, 4).map((campaign) => (
                  <div
                    key={campaign.id}
                    className="rounded-[22px] border border-slate-200/70 px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{campaign.subject}</p>
                        <p className="mt-2 line-clamp-2 text-sm text-slate-500">{campaign.body}</p>
                      </div>
                      <div className="text-sm text-slate-500">{compactDate(campaign.createdAt)}</div>
                    </div>
                    <div className="mt-4 flex gap-3 text-sm">
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        {campaign.sentCount} sent
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-amber-700">
                        <MailCheck className="h-4 w-4" />
                        {campaign.failedCount} failed
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              Recipient selector
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">
              Choose exactly who gets this send
            </h2>
          </div>
          <button
            type="button"
            onClick={() =>
              setSelectedContactIds((current) =>
                current.length === contacts.length ? [] : contacts.map((contact) => contact.id),
              )
            }
            className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            {selectedContactIds.length === contacts.length ? "Clear all" : "Select all"}
          </button>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map((contact) => {
            const checked = selectedContactIds.includes(contact.id);

            return (
              <label
                key={contact.id}
                className={`flex cursor-pointer items-start gap-3 rounded-[22px] border px-4 py-4 transition ${
                  checked
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleContact(contact.id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{contact.name ?? "Unnamed contact"}</span>
                  <span className="mt-1 block truncate text-sm opacity-80">{contact.email}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TemplateCard({
  active,
  title,
  description,
  onClick,
}: {
  active: boolean;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[24px] border p-4 text-left transition ${
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
      }`}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-2 line-clamp-2 text-sm opacity-80">{description || "Start from scratch"}</p>
    </button>
  );
}

function ProgressTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function renderDynamicFieldBadges(contact: Contact) {
  if (
    typeof contact.dynamicFields !== "object" ||
    !contact.dynamicFields ||
    Array.isArray(contact.dynamicFields)
  ) {
    return null;
  }

  return Object.entries(contact.dynamicFields).map(([key, value]) => (
    <span
      key={key}
      className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600"
    >
      {key}: {String(value)}
    </span>
  ));
}
