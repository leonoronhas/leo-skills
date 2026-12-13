# Round 2 questions by family

- **Tenant/data isolation:** Does this touch tenant-scoped data? How is isolation enforced? Can one tenant see another's data through this path?
- **Authz on every entry point:** Is access checked on every route, job, and webhook that reaches this? Is identity taken from a trusted source, not the request body?
- **Money and test-vs-live credentials:** Can this move money? How is test vs live selected, and are test runs on sandbox credentials only? Any new webhook endpoints, and are their signatures verified?
- **Outbound sends:** Can this email, text, or call a real customer? What stops a test or seed run from sending?
- **Time zones and date math:** Calendar date or instant? Whose time zone? Any raw system clock where a shared date utility exists?
- **Migrations and backfills:** Reversible? Safe on a large table and on existing rows? Do new NOT NULL columns, tightened constraints, and seed or fixture data still hold?
- **Feature flags:** Does this need one? Is any flag inert, or left on forever?
