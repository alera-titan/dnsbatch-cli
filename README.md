# dnsbatch-cli

Look up A and CNAME records for a list of domains and print them as CSV.

```
node --experimental-strip-types src/dnsbatch.ts domains.txt --types A,CNAME
```

Still learning the Node DNS module, so expect small changes.
