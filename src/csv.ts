import type { LookupResult } from "./records.ts";

const HEADER = ["domain", "type", "values", "error"];

export function escapeField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsvHeader(): string {
  return HEADER.join(",");
}

export function toCsvRow(result: LookupResult): string {
  const values = result.values.join(" ");
  return [
    escapeField(result.domain),
    escapeField(result.type),
    escapeField(values),
    escapeField(result.error ?? ""),
  ].join(",");
}

export function toJsonlLine(result: LookupResult): string {
  return JSON.stringify({
    domain: result.domain,
    type: result.type,
    values: result.values,
    error: result.error,
  });
}
