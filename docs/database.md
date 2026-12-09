# Database access and migrations

How access to the Azure PostgreSQL `workflow` database is granted and why migrations run from the cluster. Connection setup is in the [README](../README.md#azure-postgresql-with-microsoft-entra); authentication decisions are in [architecture](./architecture.md#azure-resource-authentication).

> [!NOTE]
> Claims marked **unverified** have not been run or confirmed.

## Access is granted inside PostgreSQL

Azure RBAC gets a principal through the front door (an Entra token), but what it may do in the database is controlled by PostgreSQL roles and grants. Nothing in Azure or in this repository grants table access automatically.

- Each principal (the managed identity, a local development service principal, a person) is a PostgreSQL role mapped by an Entra administrator.
- A role can read or write a table only if it owns it or someone granted it privileges. Reading `drizzle.__drizzle_migrations` needs its own `USAGE` on the `drizzle` schema.
- New tables get no automatic grants. Run once as the owner so future tables are covered (**unverified** whether Terraform in the infrastructure repository already does this):

```sql
ALTER DEFAULT PRIVILEGES FOR ROLE "platform-services-mi" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "<local-dev-role>";
```

- Being an Entra or `azure_pg_admin` administrator is not ownership. An administrator can usually read and write rows, but `ALTER TABLE` needs the owner. Membership in another role does not inherit its privileges unless granted `WITH INHERIT TRUE`.

## Identity or role

`platform-services-mi` is both. As a managed identity it proves who the app is (workload identity gets an Entra token, which is the connection password). As a PostgreSQL role of the same name it owns objects. `SET ROLE` and ownership refer to the role. Do not confuse it with `StepRole` (planner, coder); name any database-role code `databaseRole` or similar.

## Migrations

### Run from Cluster

The tables are owned by the managed identity, because the pod applies migrations at startup as `platform-services-mi` ([`server/db/migrate.ts`](../server/db/migrate.ts)). Readiness fails until they finish. So a migration for the shared database has to run from the cluster, as that identity. To test a migration locally, use the disposable database: `npm run db:up`, `npm run db:migrate`, `npm run test:db`.

### Run locally? No.

> [!WARNING]
> Running migrations locally even as an admin will conflict with table ownerships breaking future migrations.

Three things block it, and fixing one leaves the others:

- **Authentication:** `npm run db:migrate` cannot connect. [`drizzle.config.ts`](../drizzle.config.ts) gives drizzle-kit the bare `NUXT_DATABASE_URL`, with no password and no Entra token callback (inferred from the code, not run). Drizzle hides the cause in its error output.
- **Permissions:** only the owner, `platform-services-mi`, can migrate. The local development role lacks `USAGE` on the `drizzle` schema and `CREATE` on `public`. An administrator fails with a must-be-owner error on `ALTER`, and any table they create is owned by them, so the app cannot alter it later. Never transfer ownership to a person.
- **Credential order:** `DefaultAzureCredential` tries the `AZURE_*` service-principal variables in `.env` before Azure CLI. To act as yourself, remove them from the environment and run `az login`. This also changes the Blob client's credential.

### What it would take

New code: a runner that calls `migrateDatabase()`, and `SET ROLE "platform-services-mi"` on every connection (a node-postgres `connect` handler). `GRANT "platform-services-mi" TO <person> WITH INHERIT TRUE` allows `ALTER` but not ownership of new tables. **Unverified:** whether `PGOPTIONS="-c role=platform-services-mi"` works instead, and whether Azure accepts the `role` startup parameter.

### Local UI work

Running the app locally against the Azure database and storage for UI work is fine: it needs only the read/write grants above, not migration rights. Migrate through the cluster first.

## Decision log

| Date / context | Decision |
| --- | --- |
| 2026-12-09 / local migrations | Migrations for the shared database run only from the cluster as `platform-services-mi`, which owns the tables. Local runs against Azure are not supported; the gotchas above are the reason. |
