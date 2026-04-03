const VARIABLE_PATTERN = /{{\s*([\w.-]+)\s*}}/g;

type DynamicFields = Record<string, string | number | boolean | null | undefined>;
type PersonalizationContact = {
  name?: string | null;
  email: string;
  dynamicFields?: unknown;
};

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function normalizeTemplateField(value: string) {
  return value.replace(/\r\n/g, "\n").trim();
}

export function personalizeText(
  template: string,
  contact: PersonalizationContact,
  extraFields?: DynamicFields,
) {
  const fields: DynamicFields = {
    name: contact.name ?? "",
    email: contact.email,
    ...(isDynamicFields(contact.dynamicFields) ? contact.dynamicFields : {}),
    ...(extraFields ?? {}),
  };

  return template.replace(VARIABLE_PATTERN, (_, key: string) => {
    const value = fields[key];
    return value == null ? "" : String(value);
  });
}

export function renderEmailHtml(body: string) {
  return `<div style="font-family:Inter,Arial,sans-serif;line-height:1.7;color:#10212b">${escapeHtml(
    body,
  ).replace(/\n/g, "<br />")}</div>`;
}

export function listTemplateVariables(...values: string[]) {
  const variables = new Set<string>();

  for (const value of values) {
    for (const match of value.matchAll(VARIABLE_PATTERN)) {
      if (match[1]) {
        variables.add(match[1]);
      }
    }
  }

  return [...variables];
}

function isDynamicFields(value: unknown): value is DynamicFields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
