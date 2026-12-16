import test from "node:test";
import assert from "node:assert/strict";

import { parseTypes } from "../src/records.ts";
import { escapeField, toCsvHeader, toJsonlLine } from "../src/csv.ts";

test("escapeField leaves simple values alone", () => {
  assert.equal(escapeField("alpha.test"), "alpha.test");
  assert.equal(escapeField(""), "");
});

test("escapeField quotes newlines", () => {
  assert.equal(escapeField("line\nbreak"), '"line\nbreak"');
});

test("toCsvHeader is stable", () => {
  assert.equal(toCsvHeader(), "domain,type,values,error");
});

test("toJsonlLine keeps an empty values array", () => {
  const line = toJsonlLine({
    domain: "alpha.test",
    type: "CNAME",
    values: [],
    error: "ENODATA",
  });
  const parsed = JSON.parse(line);
  assert.deepEqual(parsed.values, []);
  assert.equal(parsed.error, "ENODATA");
});

test("parseTypes keeps the requested order", () => {
  assert.deepEqual(parseTypes("CNAME,A"), ["CNAME", "A"]);
});
