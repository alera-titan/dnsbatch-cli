# dnsbatch-cli

A small command line tool that looks up A and CNAME records for a list of
domains and prints one row per record. It started as a way to practise
Node's `dns/promises` module, so the code stays close to the docs.

```
node --experimental-strip-types src/dnsbatch.ts domains.txt --types A,CNAME
```

`domains.txt` holds one domain per line. Blank lines and `#` comments are
skipped, and duplicate entries are collapsed. Add `--format jsonl` to stream
one JSON object per line instead of CSV, or `--concurrency 8` to widen the
worker pool.

Run the tests with `node --test --experimental-strip-types tests/`.
