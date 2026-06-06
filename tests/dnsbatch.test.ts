import test from "node:test";
import assert from "node:assert/strict";

import type { LookupFn } from "../src/dnsbatch.ts";
import { parseCli, runBatch } from "../src/dnsbatch.ts";
import { parseDomains, parseTypes } from "../src/records.ts";
import { escapeField, toCsvRow } from "../src/csv.ts";

function collector(): { write: (chunk: string) => void; text: () => string } {
  const parts: string[] = [];
  return {
    write: (chunk: string) => {
      parts.push(chunk);
    },
    text: () => parts.join(""),
  };
}

const fakeLookup: LookupFn = async (domain, type) => {
  if (domain === "missing.test") {
    throw new Error("ENOTFOUND");
  }
  if (type === "A") {
    return ["192.0.2.10"];
  }
  return [`alias.${domain}`];
};

test("parseDomains skips comments and blanks", () => {
  const result = parseDomains("# header\n\nAlpha.test\nbeta.test.\n");
  assert.deepEqual(result.domains, ["alpha.test", "beta.test"]);
  assert.deepEqual(result.skipped, []);
});

test("parseDomains collapses duplicates and reports junk", () => {
  const result = parseDomains("one.test\none.test\nnot a domain\n");
  assert.deepEqual(result.domains, ["one.test"]);
  assert.deepEqual(result.skipped, ["not a domain"]);
});

test("parseTypes upper cases and de-duplicates", () => {
  assert.deepEqual(parseTypes("a,cname,A"), ["A", "CNAME"]);
});

test("parseTypes rejects unknown record types", () => {
  assert.throws(() => parseTypes("MX"), /unsupported record type/);
});

test("escapeField quotes commas and quotes", () => {
  assert.equal(escapeField("plain"), "plain");
  assert.equal(escapeField("a,b"), '"a,b"');
  assert.equal(escapeField('say "hi"'), '"say ""hi"""');
});

test("toCsvRow joins multiple values with spaces", () => {
  const row = toCsvRow({
    domain: "alpha.test",
    type: "A",
    values: ["192.0.2.10", "192.0.2.11"],
    error: null,
  });
  assert.equal(row, "alpha.test,A,192.0.2.10 192.0.2.11,");
});

test("runBatch writes a header and one row per lookup", async () => {
  const sink = collector();
  const failures = await runBatch({
    domains: ["alpha.test", "beta.test"],
    types: ["A"],
    format: "csv",
    concurrency: 2,
    lookup: fakeLookup,
    write: sink.write,
  });
  assert.equal(failures, 0);
  const lines = sink.text().trimEnd().split("\n");
  assert.equal(lines[0], "domain,type,values,error");
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^alpha\.test,A,192\.0\.2\.10,$/);
});

test("runBatch streams jsonl and counts failures", async () => {
  const sink = collector();
  const failures = await runBatch({
    domains: ["alpha.test", "missing.test"],
    types: ["A", "CNAME"],
    format: "jsonl",
    concurrency: 1,
    lookup: fakeLookup,
    write: sink.write,
  });
  assert.equal(failures, 2);
  const rows = sink.text().trimEnd().split("\n").map((line) => JSON.parse(line));
  assert.equal(rows.length, 4);
  assert.equal(rows[1].type, "CNAME");
  assert.equal(rows[2].error, "ENOTFOUND");
});

test("parseCli fills in defaults", () => {
  const options = parseCli(["domains.txt"]);
  assert.equal(options.input, "domains.txt");
  assert.deepEqual(options.types, ["A"]);
  assert.equal(options.format, "csv");
  assert.equal(options.concurrency, 4);
});

test("parseCli reads flags", () => {
  const options = parseCli([
    "list.txt",
    "--types",
    "A,CNAME",
    "--format",
    "jsonl",
    "--concurrency",
    "8",
  ]);
  assert.deepEqual(options.types, ["A", "CNAME"]);
  assert.equal(options.format, "jsonl");
  assert.equal(options.concurrency, 8);
});
