From the project root (Git Bash):

```sh
npx tsc src/shared/utils/sql-risk.utils.ts --target ES2020 --module commonjs --outDir .guardian-test --skipLibCheck
node tests/query-guardian.smoke.cjs "$(pwd)/.guardian-test/sql-risk.utils.js"
rm -rf .guardian-test
```

Run SHOW FULL COLUMNS FROM db_test.users in the query editor on a test connection. Existing production protection and manual transaction restrictions remain unchanged. SHOW WHERE expressions and arbitrary EXPLAIN statements remain unsupported by this classifier. This is lexical review, not a SQL grammar or authorization boundary.
