"use client";

import type { Template } from "@prisma/client";
import { LoaderCircle, PencilLine, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

type TemplatesManagerProps = {
  initialTemplates: Template[];
};

type DraftTemplate = {
  id?: string;
  name: string;
  subject: string;
  body: string;
};

const emptyDraft: DraftTemplate = {
  name: "",
  subject: "",
  body: "",
};

export function TemplatesManager({ initialTemplates }: TemplatesManagerProps) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [draft, setDraft] = useState<DraftTemplate>(initialTemplates[0] ?? emptyDraft);
  const [message, setMessage] = useState("Save reusable templates here for one-click sends later.");
  const [isPending, startTransition] = useTransition();

  async function saveTemplate() {
    const method = draft.id ? "PATCH" : "POST";
    const endpoint = draft.id ? `/api/templates/${draft.id}` : "/api/templates";

    const response = await fetch(endpoint, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: draft.name,
        subject: draft.subject,
        body: draft.body,
      }),
    });

    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setMessage(payload.error ?? "Unable to save template.");
      return;
    }

    if (draft.id) {
      startTransition(() => {
        setTemplates((current) =>
          current.map((template) => (template.id === draft.id ? { ...template, ...draft } as Template : template)),
        );
      });
      setMessage("Template updated.");
      return;
    }

    const payload = (await response.json()) as { template: Template };
    startTransition(() => {
      setTemplates((current) => [payload.template, ...current]);
      setDraft(payload.template);
    });
    setMessage("Template created.");
  }

  async function deleteTemplate(id: string) {
    const response = await fetch(`/api/templates/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      setMessage("Unable to delete template.");
      return;
    }

    startTransition(() => {
      const nextTemplates = templates.filter((template) => template.id !== id);
      setTemplates(nextTemplates);
      setDraft(nextTemplates[0] ?? emptyDraft);
    });

    setMessage("Template deleted.");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              Saved templates
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">{templates.length}</h2>
          </div>
          <button
            type="button"
            onClick={() => setDraft(emptyDraft)}
            className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New
          </button>
        </div>
        <div className="mt-5 space-y-3">
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => setDraft(template)}
              className={`w-full rounded-[22px] border px-4 py-4 text-left transition ${
                draft.id === template.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <p className="font-semibold">{template.name}</p>
              <p className="mt-2 line-clamp-2 text-sm opacity-80">{template.subject}</p>
            </button>
          ))}
          {templates.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
              No saved templates yet. Create one from scratch on the right.
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              Editor
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">
              {draft.id ? "Update saved template" : "Create a reusable template"}
            </h2>
          </div>
          <div className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm text-emerald-700">{message}</div>
        </div>

        <div className="mt-6 grid gap-5">
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Template name
            <input
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="Launch sequence"
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Subject
            <input
              value={draft.subject}
              onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))}
              placeholder="Your subject line"
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Body
            <textarea
              value={draft.body}
              onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
              placeholder={"Hi {{name}},\n\nYour message goes here."}
              rows={12}
              className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4 text-slate-900 outline-none transition focus:border-slate-400 focus:bg-white"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={saveTemplate}
            className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <PencilLine className="h-4 w-4" />}
            {draft.id ? "Save changes" : "Create template"}
          </button>
          {draft.id ? (
            <button
              type="button"
              onClick={() => deleteTemplate(draft.id!)}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
