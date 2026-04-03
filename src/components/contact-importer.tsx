"use client";

import type { Contact } from "@prisma/client";
import Papa from "papaparse";
import { LoaderCircle, UploadCloud } from "lucide-react";
import { useState } from "react";

type ContactImporterProps = {
  onImported: (contacts: Contact[]) => void;
  compact?: boolean;
};

export function ContactImporter({ onImported, compact = false }: ContactImporterProps) {
  const [status, setStatus] = useState<string>("CSV upload accepts any columns with at least an email field.");
  const [isUploading, setIsUploading] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setIsUploading(true);
    setStatus(`Parsing ${file.name}...`);

    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const response = await fetch("/api/contacts/upload", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ rows: results.data }),
          });

          const payload = (await response.json()) as {
            contacts?: Contact[];
            importedCount?: number;
            invalidCount?: number;
            error?: string;
          };

          if (!response.ok || !payload.contacts) {
            throw new Error(payload.error ?? "Upload failed.");
          }

          onImported(payload.contacts);
          setStatus(
            `Imported ${payload.importedCount ?? 0} contacts. Filtered ${payload.invalidCount ?? 0} invalid rows.`,
          );
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Upload failed.");
        } finally {
          setIsUploading(false);
          event.target.value = "";
        }
      },
      error: (error) => {
        setStatus(error.message);
        setIsUploading(false);
        event.target.value = "";
      },
    });
  }

  return (
    <div
      className={
        compact
          ? "rounded-[24px] border border-dashed border-slate-300 bg-slate-50/70 p-4"
          : "rounded-[28px] border border-dashed border-slate-300 bg-white/75 p-5"
      }
    >
      <label className="flex cursor-pointer flex-col gap-3 text-left">
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-white">
          {isUploading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
          Upload CSV
        </span>
        <span className="text-sm font-medium text-slate-900">
          Drag in a contact export or click to choose a file.
        </span>
        <span className="text-sm text-slate-500">{status}</span>
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
      </label>
    </div>
  );
}
