"use client";

import {
  CheckCircle2,
  CircleAlert,
  Database,
  LoaderCircle,
  MailCheck,
  Rocket,
  Save,
  Shield,
  Sparkles,
  UploadCloud,
  UserPlus,
} from "lucide-react";
import Papa from "papaparse";
import { useEffect, useMemo, useState } from "react";

import { defaultTemplates } from "@/lib/default-templates";
import { listTemplateVariables, personalizeText } from "@/lib/personalization";
import type { RuntimeStatus } from "@/lib/runtime-config";
import { compactDate, formatNumber, sleep } from "@/lib/utils";
import { isValidEmail } from "@/lib/validation";

type LocalContact = {
  id: string;
  name: string | null;
  email: string;
  dynamicFields: Record<string, string>;
  createdAt: string;
};

type LocalTemplate = {
  id: string;
  name: string;
  subject: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

type LocalCampaign = {
  id: string;
  subject: string;
  body: string;
  sentCount: number;
  failedCount: number;
  createdAt: string;
  mode: "simulated";
};

type LocalSendStatus = {
  id: string;
  email: string;
  name: string | null;
  status: "sent" | "failed";
  message?: string;
};

type LocalWorkspaceProps = {
  runtimeStatus: RuntimeStatus;
};

const contactsStorageKey = "ics-local-contacts";
const templatesStorageKey = "ics-local-templates";
const campaignsStorageKey = "ics-local-campaigns";

const starterContacts: LocalContact[] = [
  {
    id: "starter-contact-1",
    name: "Aarav Mehta",
    email: "aarav@example.com",
    dynamicFields: {
      company: "Northwind Labs",
      city: "Mumbai",
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: "starter-contact-2",
    name: "Maya Kapoor",
    email: "maya@example.com",
    dynamicFields: {
      company: "Orbit Studio",
      city: "Delhi",
    },
    createdAt: new Date().toISOString(),
  },
];

type ProgressState = {
  sending: boolean;
  processed: number;
  total: number;
  sentCount: number;
  failedCount: number;
  statuses: LocalSendStatus[];
  error?: string;
};

const initialProgress: ProgressState = {
  sending: false,
  processed: 0,
  total: 0,
  sentCount: 0,
  failedCount: 0,
  statuses: [],
};

export function LocalWorkspace({ runtimeStatus }: LocalWorkspaceProps) {
  const [hasHydrated, setHasHydrated] = useState(false);
  const [contacts, setContacts] = useState<LocalContact[]>(starterContacts);
  const [templates, setTemplates] = useState<LocalTemplate[]>([]);
  const [campaigns, setCampaigns] = useState<LocalCampaign[]>([]);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>(
    starterContacts.map((contact) => contact.id),
  );
  const [previewContactId, setPreviewContactId] = useState<string | null>(starterContacts[0]?.id ?? null);
  const [activeTemplateKey, setActiveTemplateKey] = useState(`default:${defaultTemplates[0]?.id ?? "blank"}`);
  const [subject, setSubject] = useState(defaultTemplates[0]?.subject ?? "");
  const [body, setBody] = useState(defaultTemplates[0]?.body ?? "");
  const [templateName, setTemplateName] = useState("");
  const [manualContact, setManualContact] = useState({
    name: "",
    email: "",
    company: "",
  });
  const [statusMessage, setStatusMessage] = useState(
    "Local workspace mode is active. You can fully test the workflow here.",
  );
  const [progress, setProgress] = useState<ProgressState>(initialProgress);

  useEffect(() => {
    const storedContacts = readStorage<LocalContact[]>(contactsStorageKey);
    const storedTemplates = readStorage<LocalTemplate[]>(templatesStorageKey);
    const storedCampaigns = readStorage<LocalCampaign[]>(campaignsStorageKey);

    queueMicrotask(() => {
      if (storedContacts?.length) {
        setContacts(storedContacts);
        setSelectedContactIds(storedContacts.map((contact) => contact.id));
        setPreviewContactId(storedContacts[0]?.id ?? null);
      }

      if (storedTemplates) {
        setTemplates(storedTemplates);
      }

      if (storedCampaigns) {
        setCampaigns(storedCampaigns);
      }

      setHasHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }

    writeStorage(contactsStorageKey, contacts);
  }, [contacts, hasHydrated]);

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }

    writeStorage(templatesStorageKey, templates);
  }, [templates, hasHydrated]);

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }

    writeStorage(campaignsStorageKey, campaigns);
  }, [campaigns, hasHydrated]);

  const previewContact =
    contacts.find((contact) => contact.id === previewContactId) ?? contacts[0] ?? null;
  const activeTemplateVariables = listTemplateVariables(subject, body);
  const personalizedSubject = previewContact
    ? personalizeText(subject, previewContact, {
        sender_name: "Instant Campaign Sender",
      })
    : subject;
  const personalizedBody = previewContact
    ? personalizeText(body, previewContact, {
        sender_name: "Instant Campaign Sender",
      })
    : body;
  const progressPercent =
    progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;
  const selectedContacts = useMemo(
    () => contacts.filter((contact) => selectedContactIds.includes(contact.id)),
    [contacts, selectedContactIds],
  );

  function applyTemplate(key: string) {
    setActiveTemplateKey(key);

    if (key === "blank") {
      setSubject("");
      setBody("");
      return;
    }

    if (key.startsWith("default:")) {
      const template = defaultTemplates.find((item) => item.id === key.replace("default:", ""));

      if (template) {
        setSubject(template.subject);
        setBody(template.body);
      }

      return;
    }

    const template = templates.find((item) => item.id === key.replace("saved:", ""));

    if (template) {
      setSubject(template.subject);
      setBody(template.body);
      setTemplateName(template.name);
    }
  }

  function handleCsvUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setStatusMessage(`Parsing ${file.name}...`);

    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const { imported, invalid } = parseCsvRows(results.data);

        if (imported.length === 0) {
          setStatusMessage("No valid contacts found in that file.");
          event.target.value = "";
          return;
        }

        setContacts((current) => mergeContacts(current, imported));
        setSelectedContactIds((current) => {
          const nextIds = new Set(current);
          imported.forEach((contact) => nextIds.add(contact.id));
          return [...nextIds];
        });
        setPreviewContactId(imported[0]?.id ?? previewContactId);
        setStatusMessage(
          `Imported ${imported.length} contacts into local workspace. Filtered ${invalid} invalid rows.`,
        );
        event.target.value = "";
      },
      error: (error) => {
        setStatusMessage(error.message);
        event.target.value = "";
      },
    });
  }

  function addManualContact() {
    if (!manualContact.email.trim() || !isValidEmail(manualContact.email.trim().toLowerCase())) {
      setStatusMessage("Enter a valid email address to add a contact.");
      return;
    }

    const nextContact: LocalContact = {
      id: createId(),
      name: manualContact.name.trim() || null,
      email: manualContact.email.trim().toLowerCase(),
      dynamicFields: manualContact.company.trim()
        ? { company: manualContact.company.trim() }
        : {},
      createdAt: new Date().toISOString(),
    };

    setContacts((current) => mergeContacts(current, [nextContact]));
    setSelectedContactIds((current) => [...new Set([...current, nextContact.id])]);
    setPreviewContactId(nextContact.id);
    setManualContact({
      name: "",
      email: "",
      company: "",
    });
    setStatusMessage(`Added ${nextContact.email} to the local workspace.`);
  }

  function saveTemplate() {
    if (!templateName.trim() || !subject.trim() || !body.trim()) {
      setStatusMessage("Add a template name, subject, and body before saving.");
      return;
    }

    const nextTemplate: LocalTemplate = {
      id: createId(),
      name: templateName.trim(),
      subject: subject.trim(),
      body: body.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setTemplates((current) => [nextTemplate, ...current]);
    setActiveTemplateKey(`saved:${nextTemplate.id}`);
    setStatusMessage(`Saved "${nextTemplate.name}" in local templates.`);
  }

  function toggleContact(contactId: string) {
    setSelectedContactIds((current) =>
      current.includes(contactId)
        ? current.filter((id) => id !== contactId)
        : [...current, contactId],
    );
  }

  async function simulateSend() {
    if (!subject.trim() || !body.trim()) {
      setProgress({
        ...initialProgress,
        error: "Write your subject and body before sending.",
      });
      return;
    }

    if (selectedContacts.length === 0) {
      setProgress({
        ...initialProgress,
        error: "Choose at least one recipient before sending.",
      });
      return;
    }

    setProgress({
      sending: true,
      processed: 0,
      total: selectedContacts.length,
      sentCount: 0,
      failedCount: 0,
      statuses: [],
    });
    setStatusMessage(
      "Simulation mode is running. Configure Database, Google Auth, and Resend to unlock real delivery.",
    );

    const nextStatuses: LocalSendStatus[] = [];
    let sentCount = 0;
    let failedCount = 0;
    const batchSize = 12;

    for (let index = 0; index < selectedContacts.length; index += batchSize) {
      const batch = selectedContacts.slice(index, index + batchSize);

      await Promise.all(
        batch.map(async (contact, batchIndex) => {
          await sleep(80 + batchIndex * 30);

          const shouldFail = contact.email.includes("fail") || contact.email.includes("bounce");
          const status: LocalSendStatus = shouldFail
            ? {
                id: contact.id,
                email: contact.email,
                name: contact.name,
                status: "failed",
                message: "Simulated bounce for local testing.",
              }
            : {
                id: contact.id,
                email: contact.email,
                name: contact.name,
                status: "sent",
              };

          if (status.status === "sent") {
            sentCount += 1;
          } else {
            failedCount += 1;
          }

          nextStatuses.push(status);
        }),
      );

      setProgress({
        sending: true,
        processed: Math.min(index + batch.length, selectedContacts.length),
        total: selectedContacts.length,
        sentCount,
        failedCount,
        statuses: [...nextStatuses],
      });

      if (index + batch.length < selectedContacts.length) {
        await sleep(220);
      }
    }

    const nextCampaign: LocalCampaign = {
      id: createId(),
      subject: subject.trim(),
      body: body.trim(),
      sentCount,
      failedCount,
      createdAt: new Date().toISOString(),
      mode: "simulated",
    };

    setCampaigns((current) => [nextCampaign, ...current]);
    setProgress({
      sending: false,
      processed: selectedContacts.length,
      total: selectedContacts.length,
      sentCount,
      failedCount,
      statuses: nextStatuses,
    });
    setStatusMessage(
      "Local send simulation completed. Add real service keys to move from preview mode to production sending.",
    );
  }

  return (
    <main className="page-shell min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-6 py-6 lg:px-10">
        <header className="rounded-[30px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-slate-500">
                Instant Campaign Sender
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
                Local workspace mode
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
                The full campaign workflow is live below. This mode exists because your production
                services are not fully configured yet, so you can still build, test, and understand
                the product without staring at a landing page.
              </p>
            </div>
            <div className="rounded-[24px] bg-slate-950 px-5 py-4 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/80">
                Current mode
              </p>
              <p className="mt-2 text-lg font-semibold">Interactive simulation</p>
              <p className="mt-2 max-w-xs text-sm leading-6 text-slate-300">
                Real delivery unlocks when Database, Google Auth, and Resend are configured.
              </p>
            </div>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-5">
          <StatusCard
            icon={Database}
            title="Database"
            configured={runtimeStatus.databaseConfigured}
            detail="PostgreSQL stores users, contacts, templates, and campaigns."
          />
          <StatusCard
            icon={Shield}
            title="Google Auth"
            configured={runtimeStatus.googleAuthConfigured && runtimeStatus.nextAuthConfigured}
            detail="Google OAuth is required for real multi-user account access."
          />
          <StatusCard
            icon={MailCheck}
            title="Resend"
            configured={runtimeStatus.resendConfigured}
            detail="Resend delivers the actual campaign emails."
          />
          <StatusCard
            icon={Sparkles}
            title="Stripe"
            configured={runtimeStatus.stripeConfigured}
            detail="Stripe powers plan upgrades and billing."
          />
          <div className="rounded-[24px] border border-dashed border-slate-300 bg-white/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              First run
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600">{statusMessage}</p>
          </div>
        </section>

        <section className="grid gap-6 2xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Contacts
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  Upload or add recipients
                </h2>
                <label className="mt-5 flex cursor-pointer flex-col gap-3 rounded-[22px] border border-dashed border-slate-300 bg-slate-50 p-4">
                  <span className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-white">
                    <UploadCloud className="h-3.5 w-3.5" />
                    Upload CSV
                  </span>
                  <span className="text-sm font-medium text-slate-900">
                    CSV parsing works locally right now. Include at least an `email` column.
                  </span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleCsvUpload}
                  />
                </label>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <input
                    value={manualContact.name}
                    onChange={(event) =>
                      setManualContact((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="Name"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                  />
                  <input
                    value={manualContact.email}
                    onChange={(event) =>
                      setManualContact((current) => ({ ...current, email: event.target.value }))
                    }
                    placeholder="Email"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                  />
                  <input
                    value={manualContact.company}
                    onChange={(event) =>
                      setManualContact((current) => ({ ...current, company: event.target.value }))
                    }
                    placeholder="Company"
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={addManualContact}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  <UserPlus className="h-4 w-4" />
                  Add contact
                </button>
              </div>

              <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Template source
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  Start from a real campaign layout
                </h2>
                <div className="mt-5 grid gap-3">
                  <TemplateChoice
                    active={activeTemplateKey === "blank"}
                    title="Blank canvas"
                    description="Start from scratch."
                    onClick={() => applyTemplate("blank")}
                  />
                  {defaultTemplates.map((template) => (
                    <TemplateChoice
                      key={template.id}
                      active={activeTemplateKey === `default:${template.id}`}
                      title={template.name}
                      description={template.subject}
                      onClick={() => applyTemplate(`default:${template.id}`)}
                    />
                  ))}
                  {templates.map((template) => (
                    <TemplateChoice
                      key={template.id}
                      active={activeTemplateKey === `saved:${template.id}`}
                      title={template.name}
                      description={template.subject}
                      onClick={() => applyTemplate(`saved:${template.id}`)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                    Inline editor
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                    Edit your campaign directly
                  </h2>
                </div>
                <div className="rounded-full bg-amber-50 px-3 py-1.5 text-sm text-amber-700">
                  Auto-updating draft
                </div>
              </div>

              <div className="mt-6 grid gap-5">
                <input
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Campaign subject"
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                />
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={12}
                  placeholder={"Hi {{name}},\n\nWrite your message here."}
                  className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-7 text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {activeTemplateVariables.length > 0 ? (
                  activeTemplateVariables.map((variable) => (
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

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <input
                  value={templateName}
                  onChange={(event) => setTemplateName(event.target.value)}
                  placeholder="Template name to save"
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={saveTemplate}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <Save className="h-4 w-4" />
                  Save template
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(15,23,42,0.97),rgba(15,23,42,0.92))] p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.18)]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200/80">
                    Personalization preview
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold">See the real output</h2>
                </div>
                <div className="rounded-full bg-white/10 px-3 py-1.5 text-sm text-white/80">
                  {selectedContactIds.length} selected
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {contacts.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => setPreviewContactId(contact.id)}
                    className={`rounded-full px-3 py-2 text-sm transition ${
                      previewContact?.id === contact.id
                        ? "bg-white text-slate-900"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    {contact.name ?? contact.email}
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-[24px] bg-white p-5 text-slate-900">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Subject
                </p>
                <p className="mt-2 text-lg font-semibold">{personalizedSubject || "No subject yet"}</p>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Body
                </p>
                <div className="mt-2 whitespace-pre-wrap rounded-[20px] bg-slate-50 p-4 text-sm leading-7 text-slate-700">
                  {personalizedBody || "No body yet"}
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                    Master send
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                    Run the workflow now
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={simulateSend}
                  disabled={progress.sending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(90deg,#0f172a,#0f766e)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {progress.sending ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Rocket className="h-4 w-4" />
                  )}
                  Send Campaign
                </button>
              </div>

              <div className="mt-5 rounded-[24px] bg-slate-50 p-4">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Simulation progress</span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="mt-3 h-2.5 rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#14b8a6,#f59e0b)]"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <MetricCard label="Processed" value={`${progress.processed}/${progress.total || selectedContacts.length}`} />
                  <MetricCard label="Sent" value={String(progress.sentCount)} />
                  <MetricCard label="Failed" value={String(progress.failedCount)} />
                </div>
                {progress.error ? (
                  <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {progress.error}
                  </p>
                ) : null}
              </div>

              <div className="mt-5 space-y-3">
                {progress.statuses.slice(-6).map((item) => (
                  <div
                    key={`${item.id}-${item.status}`}
                    className="flex items-center justify-between rounded-2xl border border-slate-200/70 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{item.name ?? item.email}</p>
                      <p className="truncate text-slate-500">{item.email}</p>
                    </div>
                    <div
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                        item.status === "sent"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {item.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Recipients
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  {formatNumber(contacts.length)} contacts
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

            <div className="mt-5 grid gap-3">
              {contacts.map((contact) => {
                const selected = selectedContactIds.includes(contact.id);

                return (
                  <label
                    key={contact.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-[22px] border px-4 py-4 transition ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleContact(contact.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{contact.name ?? "Unnamed contact"}</span>
                      <span className="mt-1 block truncate text-sm opacity-80">{contact.email}</span>
                      {contact.dynamicFields.company ? (
                        <span className="mt-1 block truncate text-xs uppercase tracking-[0.18em] opacity-60">
                          {contact.dynamicFields.company}
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Campaign history
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  Local run history
                </h2>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-600">
                Simulation only
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {campaigns.length === 0 ? (
                <div className="rounded-[22px] bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  No campaigns yet. Run a local send simulation to populate this panel.
                </div>
              ) : (
                campaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="rounded-[22px] border border-slate-200/70 px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{campaign.subject}</p>
                        <p className="mt-2 line-clamp-2 text-sm text-slate-500">{campaign.body}</p>
                      </div>
                      <p className="text-sm text-slate-500">{compactDate(campaign.createdAt)}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-sm">
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        {campaign.sentCount} sent
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-amber-700">
                        <CircleAlert className="h-4 w-4" />
                        {campaign.failedCount} failed
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function parseCsvRows(rows: Record<string, unknown>[]) {
  const imported: LocalContact[] = [];
  let invalid = 0;

  for (const row of rows) {
    const entries = Object.entries(row);
    const emailEntry = entries.find(([key]) => key.trim().toLowerCase() === "email");
    const nameEntry = entries.find(([key]) => key.trim().toLowerCase() === "name");
    const rawEmail = String(emailEntry?.[1] ?? "")
      .trim()
      .toLowerCase();

    if (!rawEmail || !isValidEmail(rawEmail)) {
      invalid += 1;
      continue;
    }

    const dynamicFields = Object.fromEntries(
      entries
        .filter(([key]) => key !== emailEntry?.[0] && key !== nameEntry?.[0])
        .map(([key, value]) => [key.trim().toLowerCase().replace(/\s+/g, "_"), String(value ?? "").trim()])
        .filter(([, value]) => Boolean(value)),
    );

    imported.push({
      id: createId(),
      name: String(nameEntry?.[1] ?? "").trim() || null,
      email: rawEmail,
      dynamicFields,
      createdAt: new Date().toISOString(),
    });
  }

  return { imported, invalid };
}

function mergeContacts(current: LocalContact[], incoming: LocalContact[]) {
  const nextByEmail = new Map(current.map((contact) => [contact.email, contact]));

  for (const contact of incoming) {
    const existing = nextByEmail.get(contact.email);

    nextByEmail.set(contact.email, {
      ...(existing ?? contact),
      ...contact,
      id: existing?.id ?? contact.id,
    });
  }

  return [...nextByEmail.values()];
}

function readStorage<T>(key: string) {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(key);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `local-${Math.random().toString(36).slice(2, 10)}`;
}

function TemplateChoice({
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
      className={`rounded-[22px] border px-4 py-4 text-left transition ${
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
      }`}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-2 line-clamp-2 text-sm opacity-80">{description}</p>
    </button>
  );
}

function StatusCard({
  icon: Icon,
  title,
  configured,
  detail,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  configured: boolean;
  detail: string;
}) {
  return (
    <div className="rounded-[24px] border border-white/70 bg-white/80 p-4 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between gap-3">
        <Icon className="h-5 w-5 text-slate-700" />
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
            configured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
          }`}
        >
          {configured ? "Configured" : "Missing"}
        </span>
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm leading-7 text-slate-600">{detail}</p>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}
