# Smart Support Desk (HomeTech PoC)

**Live:** https://smart-support-desk-nu.vercel.app (Vercel, region fra1) - public support form at [/bg](https://smart-support-desk-nu.vercel.app/bg) and [/en](https://smart-support-desk-nu.vercel.app/en).

## What it does
_TODO (2-3 sentences)._ A customer of HomeTech submits a support request in Bulgarian or English; n8n checks the order, screens the message for prompt injection, triages it with AI (department, sentiment, urgency), drafts a reply from the support handbook (RAG) and applies the refund and warranty rules R1-R8. Support staff see every ticket in a live dashboard and approve what needs a human.

## Architecture
_TODO._ Browser -> Next.js on Vercel (`/api/tickets`, server-side) -> n8n webhook (Header Auth) -> AI triage + RAG + rules -> Supabase (Postgres + pgvector) -> email reply; staff dashboard reads Supabase with Auth + RLS + Realtime.

## n8n workflows
| Workflow | Trigger | What it does |
|---|---|---|
| WF-1 Knowledge base load | _TODO_ | _TODO_ |
| WF-2 Intake and triage | Webhook POST `/webhook/support-ticket` (Header Auth) | _TODO_ |
| WF-3 Human approval and reply | _TODO_ | _TODO_ |
| Error workflow | Error Trigger | _TODO_ |

Exports: see [n8n/](n8n/).

## Variables and credentials
Names only - values live in `.env.local` (local), Vercel project settings and n8n Credentials.

| Name | Where | Purpose |
|---|---|---|
| `N8N_BASE_URL` | Vercel, server-only | n8n host |
| `N8N_WEBHOOK_SECRET` | Vercel, server-only; n8n Header Auth credential | `X-Webhook-Secret` header; also the key the form token is derived from |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, public | Supabase project URL (dashboard) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel, public | Supabase publishable key (dashboard, RLS applies) |

## Run locally
_TODO._

## Deploy
Production: https://smart-support-desk-nu.vercel.app - Vercel Git integration on `ekurtev/smart-support-desk`, every merge to `main` deploys to production; region fra1 via `vercel.json`. Environment variables are set in the Vercel project settings (names in the table above). _TODO: details._

## Security
_TODO - details below are the agreed design._
- **SQL injection:** the browser and the Next.js API never talk to the database. n8n writes through the Supabase API (PostgREST) with parameterised requests, so user text is never concatenated into SQL.
- **Prompt injection:** not blocked in the frontend or API on purpose - WF-2 detects it before any other AI step, logs it in `security_log` and routes the ticket to Manual review.
- **`security_log.original_text`** holds the *normalised* message: the API applies Unicode NFC, removes control and zero-width characters and collapses repeated whitespace before forwarding to n8n. This is deliberate - zero-width and control characters are a common way to hide injected instructions from humans and keyword filters, so stripping them makes detection more reliable. The trade-off is that the log is not a byte-exact copy of what the browser sent.
- **Abuse:** honeypot field, signed 2 s minimum fill time, best-effort in-memory rate limit (30 requests / 10 min / IP). Production option: a Vercel Firewall rate-limit rule on `/api/tickets`.
- **Headers:** CSP with per-request nonces, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options DENY.
- **Supabase:** RLS on every table, anon has no access, staff allowlist (`support_staff`), column-level UPDATE grant for `tickets.status` only.

## Accessibility
_TODO._ Target: WCAG 2.2 level AA, plus AAA 1.4.6 (contrast 7:1), 2.5.5 (target size 44x44 px) and 2.2.3 (no timing).

## What we changed in the plan and why
See [docs/corrections.md](docs/corrections.md). _TODO: summary._

## Limitations and next steps
_TODO._

## Code review and security review
_TODO: results of /code-review and /security-review and what was fixed._
