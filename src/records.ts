export type RecordType = "A" | "CNAME";

export interface DomainList {
  domains: string[];
  skipped: string[];
}

export interface LookupResult {
  domain: string;
  type: RecordType;
  values: string[];
  error: string | null;
}

const DOMAIN_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

const SUPPORTED_TYPES: RecordType[] = ["A", "CNAME"];

export function normalizeDomain(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase().replace(/\.$/, "");
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.startsWith("#")) {
    return null;
  }
  return DOMAIN_PATTERN.test(trimmed) ? trimmed : null;
}

export function parseDomains(text: string): DomainList {
  const domains: string[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    if (line.trim().length === 0) {
      continue;
    }
    const normalized = normalizeDomain(line);
    if (normalized === null) {
      if (!line.trim().startsWith("#")) {
        skipped.push(line.trim());
      }
      continue;
    }
    if (seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    domains.push(normalized);
  }
  return { domains, skipped };
}

export function parseTypes(raw: string): RecordType[] {
  const wanted: RecordType[] = [];
  for (const piece of raw.split(",")) {
    const value = piece.trim().toUpperCase();
    if (value.length === 0) {
      continue;
    }
    const match = SUPPORTED_TYPES.find((candidate) => candidate === value);
    if (match === undefined) {
      throw new Error(`unsupported record type: ${piece.trim()}`);
    }
    if (!wanted.includes(match)) {
      wanted.push(match);
    }
  }
  if (wanted.length === 0) {
    throw new Error("no record types requested");
  }
  return wanted;
}
