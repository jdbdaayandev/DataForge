# Mutation test mode

Use only a disposable database and a non-production connection. The environment variable is a database-name allowlist, not a server identity check: do not connect to a production database with the same name while testing.

PowerShell: `$env:VITE_DATAFORGE_MUTATION_TEST_DATABASE = 'db_test'; npm run dev`
Git Bash: `VITE_DATAFORGE_MUTATION_TEST_DATABASE=db_test npm run dev`

Set the variable in the launching shell (not just a Vite .env file) so both Electron main and renderer receive it. Restart after changing it. Unset it to disable writes. Existing connection policies, metadata privilege checks, InnoDB requirement, trigger and cascade restrictions remain active.

Optional mocked test (requires ts-node): `npx ts-node --transpile-only --compiler-options '{"module":"CommonJS","moduleResolution":"node"}' tests/mutation-transaction.smoke.cjs` (or use a local ts-node/register/transpile-only require hook). These tests do not contact a database. Run real integration tests on disposable MySQL 5.6, MariaDB 10.1 and MySQL 8+ before enabling production writes.
