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
| `SUPABASE_SECRET_KEY` | Vercel, server-only, **Sensitive** | Supabase secret key (role `service_role`), used only by `/api/track` to call `track_ticket` |

## Run locally
_TODO._

## Deploy
Production: https://smart-support-desk-nu.vercel.app - Vercel Git integration on `ekurtev/smart-support-desk`, every merge to `main` deploys to production; region fra1 via `vercel.json`. Environment variables are set in the Vercel project settings (names in the table above). _TODO: details._

## Track a request
- URL: [/bg/track](https://smart-support-desk-nu.vercel.app/bg/track) and [/en/track](https://smart-support-desk-nu.vercel.app/en/track), linked from the header, the footer and the success card (number prefilled).
- The customer enters the request number (SD-000123) and the email they sent it from, and sees the localized status with a short explanation, the sent and last-change times and, once it has been sent, our reply as plain text.
- How it is protected:
  - The browser only calls `POST /api/track`; it never reads Supabase. The route has the same protections as `/api/tickets` (same Origin, rate limit, JSON only, size limit, honeypot, signed form token, strict zod schema).
  - The route calls `public.track_ticket(p_number, p_email)` with the server-only `SUPABASE_SECRET_KEY`. The function is `SECURITY DEFINER` with an empty `search_path`, `EXECUTE` is granted to `service_role` only (revoked from public, anon, authenticated), and it returns only the number, status, timestamps and the reply - the reply only for Auto-answered, Approved & sent and Rejected. No name, email, order, AI fields or internal notes.
  - A wrong number and a wrong email return the same 404 and the same message ("Не намерихме запитване с този номер и имейл"), so the page cannot be used to find out which numbers or emails exist.

## Staff dashboard
- URL: https://smart-support-desk-nu.vercel.app/bg/staff (login at `/bg/staff/login`). Bulgarian only, not linked from the public site, `noindex` and `no-store`.
- Live ticket list (Supabase Realtime `postgres_changes` on `tickets`, auto-reconnect with refetch), open-ticket stats by department and urgency, filters by status / department / urgency plus search (kept in the URL), High urgency first and highlighted with colour, icon and the text "Спешно".
- Ticket detail with the customer message (plain text), AI triage, policy decision (rule + reason), refund and defect flags, AI draft and final reply, and a status change with optimistic UI and rollback.
- "Open" = every status except Closed, Approved & sent and Rejected.

### How staff accounts are created (no credentials in this repo)
1. Supabase dashboard > Authentication > Sign In / Providers: "Allow new users to sign up" is **off**; Email provider on.
2. Authentication > Users > Add user > Create new user: email + password, tick **Auto Confirm User**.
3. Approve the user by adding a row to `support_staff` (done through the Supabase MCP `execute_sql`):
   `insert into public.support_staff (user_id, email, role) select id, lower(email), 'agent' from auth.users where email = '<email>';`
A user created in step 2 but not added in step 3 can sign in but sees "Нямате достъп" and receives zero rows. The mentor test login is sent in the submission email, not stored here.

### RLS explained
| Who | orders | tickets | kb_documents, security_log, error_log | support_staff |
|---|---|---|---|---|
| anon (public site, no session) | no access | no access | no access | no access |
| signed in, not in `support_staff` | 0 rows | 0 rows, no update | no access | own row only (none) |
| signed in staff (`support_staff` row) | read all | read all, **update `status` only** | no access | own row |
| n8n (service role, server-side only) | read | insert / update | read / write | - |

- Table privileges are revoked from `anon` and `authenticated`; `authenticated` gets `SELECT` on orders/tickets/support_staff and the column-level `UPDATE (status)` on tickets. Policies use `exists (select 1 from support_staff where user_id = (select auth.uid()))`.
- Realtime applies the same SELECT policy to every subscriber, so only staff receive ticket changes.
- The dashboard uses only the publishable key plus the user's session, so the browser can never do more than RLS allows.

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
_TODO: more items._
- **Refund amount for partial returns.** `orders` stores one product line and the order total, with no line items. When a customer returns part of an order (Test 01: one of two plugs), WF-2 records the whole order amount in `refund_amount_eur` and applies R2/R3 to it. A human adjusts the amount when the return is processed. Next step: an `order_items` table so the amount per returned item can be computed.
- **Leaked password protection is off.** Supabase's HaveIBeenPwned check needs the Pro plan, so the Security Advisor shows a WARN for it (no ERROR). Mitigation: sign-ups are disabled, so nobody can create an account with a weak or leaked password; staff accounts are created only by the owner in the Supabase dashboard, with long random passwords generated by a password manager. Next step on a paid plan: turn it on under Authentication > Sign In / Providers > Email.

## Code review and security review
_TODO: results of /code-review and /security-review and what was fixed._
