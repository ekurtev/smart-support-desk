# Smart Support Desk - project rules for Claude Code

PoC for HomeTech (smart-home web shop): a customer submits a support request, n8n triages it with AI (RAG over the support handbook + deterministic rules R1-R8) and stores a ticket in Supabase; staff see tickets in a live dashboard.

## Production
- https://smart-support-desk-nu.vercel.app (Vercel Git integration, `main` deploys to production).
- Do not submit the live form to n8n for testing unless the owner says WF-2 is ready.

## Stack
- Next.js 16 (App Router, TypeScript, Tailwind v4) on Vercel, region fra1 (`vercel.json`).
- Supabase project `asqapieguklbprkbnqtr` (Postgres + pgvector, Auth, Realtime). Shared project: other courses own `lc4_*`, `lc5_*`, `lc6_*` objects.
- n8n on a separate host (`N8N_BASE_URL`), webhooks protected with Header Auth (`X-Webhook-Secret`).
- zod 4 for validation on client and server.

## Hard rules
- **Plain hyphen only.** Never use en or em dashes anywhere (UI, messages, docs, README, comments, commits, PRs). Run `npm run check:dashes` before every commit.
- **Languages.** Public UI is bilingual: Bulgarian (default, `/bg`) and English (`/en`). Every public string lives in `src/i18n/dictionaries/{bg,en}.ts` - no hard-coded text in components. Staff dashboard may be Bulgarian only. Docs, README, code comments, commits and PRs are English.
- **Secrets.** Never prefix a secret with `NEXT_PUBLIC_`. Modules that read secrets start with `import "server-only"`. Never read, print or create `.env*` files (only `.env.example` with names). Check env presence by name only.
- **Browser boundary.** The browser never calls n8n and never sees its URL; it only calls `/api/tickets`. In Specification 1 the browser and the API never touch Supabase.
- **Database.** Every schema change goes through the Supabase MCP `apply_migration` and is mirrored 1:1 in `supabase/migrations/<version>_<name>.sql`. Never touch `lc4_`/`lc5_`/`lc6_` objects. RLS on every table. Policies use `(select auth.uid())`. Run `get_advisors` (security + performance) after DDL; the Security Advisor must show no ERROR for the whole project.
- **Injection.** Do not block prompt-injection text in the frontend or API. It must reach n8n (WF-2), be logged in `security_log` and go to Manual review.
- **Rendering.** Never render user input as HTML (no `dangerouslySetInnerHTML`).
- **Errors.** Never forward raw upstream errors, stack traces or the n8n URL to the browser. Use the fixed localized messages per code.
- **Next.js 16.** Read the relevant guide in `node_modules/next/dist/docs/` before using a Next API (proxy.ts replaces middleware.ts, CSP nonces, error files).
- **Workflow.** Plan mode first for each feature; log every plan correction in `docs/corrections.md`. Commit each working stage; never merge without the owner's go.

## API contract - POST /api/tickets
Request (JSON, max 8 KB, same-origin only):
```json
{ "name": "...", "email": "...", "orderNumber": "HT-12345", "message": "...", "locale": "bg" | "en",
  "website": "" , "formToken": "<issuedAt>.<hmac>" }
```
- `website` is a honeypot and must be empty. `formToken` is a signed timestamp issued by the page; minimum age 2 s, no maximum age.
- Server-side the API calls n8n:
  `POST {N8N_BASE_URL}/webhook/support-ticket`, header `X-Webhook-Secret: {N8N_WEBHOOK_SECRET}`, timeout 55 s, route `maxDuration = 60`,
  body `{ name, email, orderNumber, message, locale }`.

Responses (always `Cache-Control: no-store`):
```json
200       { "ok": true,  "ticket": { "number": "SD-000123", "expectedResponse": "до 1 работен ден" } }
4xx/5xx   { "ok": false, "code": "VALIDATION" | "ORDER_NOT_FOUND" | "RATE_LIMITED" | "INTERNAL", "message": "<in the request locale>" }
```
| code | HTTP | when |
|---|---|---|
| VALIDATION | 400 / 413 / 415 | invalid input, body too large, wrong content type, honeypot, form sent too fast |
| ORDER_NOT_FOUND | 404 | unknown order number OR email does not match the order (same message) - decided by n8n (R1) |
| RATE_LIMITED | 429 | more than 30 requests per 10 minutes per IP |
| INTERNAL | 403 / 405 / 500 / 502 / 504 | bad Origin, wrong method, missing config, n8n error or invalid response, timeout |

n8n must answer with the same shapes: `{ok:true, ticket:{number, expectedResponse}}` or `{ok:false, code:"ORDER_NOT_FOUND"|"VALIDATION"}`. `expectedResponse` is fixed text from the WF-2 Config node in the request locale (WF-2 responds before AI triage); the frontend falls back to its dictionary text.

## Staff dashboard (Specification 2)
- Routes under `/bg/staff` (Bulgarian only; `/en/staff` redirects). Login `/bg/staff/login` with Supabase Auth email + password. Sign-ups are disabled; staff accounts are created by the owner in the Supabase dashboard.
- `@supabase/ssr` with the **publishable key only** (`src/lib/supabase/*`). No service-role or secret key in the app at all.
- The session is verified on the server with `getClaims()` in `src/proxy.ts` (staff paths) **and again** in every staff page and server action via `requireUser()` / `requireStaff()` (`src/lib/server/staff-auth.ts`). Never trust the client.
- Approved staff = a row in `support_staff`. Everything else is decided by RLS: a signed-in non-staff user gets 0 rows; the UI only shows "Нямате достъп".
- Status changes go through the `updateTicketStatus` server action with the user's own session (RLS + `GRANT UPDATE (status)`).
- **Open ticket** = every status except `Closed`, `Approved & sent` and `Rejected` (`isOpen` in `src/lib/shared/ticket-labels.ts`).
- Staff pages: `noindex`, `Cache-Control: private, no-store`, not linked from the public site. Staff text lives in `src/i18n/dictionaries/staff-bg.ts`.
- Test accounts and passwords never go into the repo (they go into the submission email). `support_staff` rows are inserted with MCP `execute_sql`, not committed migrations.

## Database (public schema)
`orders`, `tickets`, `kb_documents` (+ `match_kb_documents`), `security_log`, `error_log`, `support_staff`. anon has no access. Authenticated users listed in `support_staff` can SELECT tickets/orders and UPDATE only `tickets.status`. n8n uses the service role. `tickets` is in the `supabase_realtime` publication.
