import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { resolve4, resolveCname } from "node:dns/promises";

import type { LookupResult, RecordType } from "./records.ts";
import { parseDomains, parseTypes } from "./records.ts";
import { toCsvHeader, toCsvRow, toJsonlLine } from "./csv.ts";

export type LookupFn = (domain: string, type: RecordType) => Promise<string[]>;
export type OutputFormat = "csv" | "jsonl";

export interface CliOptions {
  input: string;
  types: RecordType[];
  format: OutputFormat;
  concurrency: number;
}

export interface RunOptions {
  domains: string[];
  types: RecordType[];
  format: OutputFormat;
  concurrency: number;
  lookup: LookupFn;
  write: (chunk: string) => void;
}

export async function defaultLookup(
  domain: string,
  type: RecordType,
): Promise<string[]> {
  if (type === "A") {
    return resolve4(domain);
  }
  return resolveCname(domain);
}

export function parseCli(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      types: { type: "string", default: "A" },
      format: { type: "string", default: "csv" },
      concurrency: { type: "string", default: "4" },
    },
  });
  const input = positionals[0];
  if (input === undefined) {
    throw new Error("usage: dnsbatch <domains.txt> --types A,CNAME");
  }
  const format: OutputFormat = values.format === "jsonl" ? "jsonl" : "csv";
  const concurrency = Number.parseInt(values.concurrency ?? "4", 10);
  if (!Number.isFinite(concurrency) || concurrency < 1) {
    throw new Error("concurrency must be a positive integer");
  }
  return {
    input,
    types: parseTypes(values.types ?? "A"),
    format,
    concurrency,
  };
}

async function lookupSafe(
  domain: string,
  type: RecordType,
  lookup: LookupFn,
): Promise<LookupResult> {
  try {
    const values = await lookup(domain, type);
    return { domain, type, values, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { domain, type, values: [], error: message };
  }
}

export async function runBatch(options: RunOptions): Promise<number> {
  const { domains, types, format, concurrency, lookup, write } = options;
  if (format === "csv") {
    write(`${toCsvHeader()}\n`);
  }
  let failures = 0;
  let next = 0;
  const workerCount = Math.max(1, Math.min(concurrency, domains.length || 1));
  const worker = async (): Promise<void> => {
    while (next < domains.length) {
      const current = next;
      next += 1;
      const domain = domains[current];
      for (const type of types) {
        const result = await lookupSafe(domain, type, lookup);
        if (result.error !== null) {
          failures += 1;
        }
        const line = format === "csv" ? toCsvRow(result) : toJsonlLine(result);
        write(`${line}\n`);
      }
    }
  };
  const pool: Promise<void>[] = [];
  for (let i = 0; i < workerCount; i += 1) {
    pool.push(worker());
  }
  await Promise.all(pool);
  return failures;
}

export async function main(argv: string[]): Promise<number> {
  const options = parseCli(argv);
  const text = await readFile(options.input, "utf8");
  const { domains, skipped } = parseDomains(text);
  for (const entry of skipped) {
    process.stderr.write(`skipping invalid domain: ${entry}\n`);
  }
  if (domains.length === 0) {
    process.stderr.write("no valid domains found\n");
    return 2;
  }
  const failures = await runBatch({
    domains,
    types: options.types,
    format: options.format,
    concurrency: options.concurrency,
    lookup: defaultLookup,
    write: (chunk) => process.stdout.write(chunk),
  });
  return failures > 0 ? 1 : 0;
}

if (process.argv[1] !== undefined && process.argv[1].endsWith("dnsbatch.ts")) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
