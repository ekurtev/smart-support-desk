# Smart Support Desk (HomeTech PoC)

**Live:** https://smart-support-desk-nu.vercel.app (Vercel, region fra1) - public support form at [/bg](https://smart-support-desk-nu.vercel.app/bg) and [/en](https://smart-support-desk-nu.vercel.app/en).

## What it does
A HomeTech customer sends a support request in Bulgarian or English and gets a ticket number at once. n8n checks the order, screens the message for prompt injection, triages it with AI (department, sentiment, urgency), drafts a reply from the support handbook (RAG with reranking) and applies the deterministic refund and warranty rules R1-R8: simple cases are answered automatically by email, everything with money, warranty, strong emotion or no handbook answer goes to a human for approval in Telegram. Staff see every ticket in a live dashboard, and customers can track their request by number and email.

## Architecture
```
Customer browser --POST /api/tickets--> Next.js on Vercel (fra1) --webhook + X-Webhook-Secret--> n8n WF-2
                 --POST /api/track----> Next.js --rpc track_ticket (secret key, server-only)--> Supabase
n8n WF-2: R1 order check -> ticket row (New) + number back to the customer -> injection check -> AI triage
          -> handbook RAG (pgvector top 8 -> Cohere rerank -> best 4) -> draft -> rules R2-R8 -> ticket update
n8n WF-3: auto-answer (Resend email) or Telegram approval (Approve / Approve with edit / Reject with edit) -> email -> ticket update
Staff browser --Supabase Auth + RLS + Realtime (publishable key)--> Supabase (Postgres + pgvector)
n8n WF-4: daily 08:00 report for the manager (stats + AI summary) by email
Any n8n failure --> WF-9 Error Handler --> error_log + Telegram notice
```
- The browser never talks to n8n and never sees its URL; the public pages never talk to Supabase directly.
- Supabase holds `orders`, `tickets`, `kb_documents` (+ `match_kb_documents`), `security_log`, `error_log`, `support_staff` and the function `track_ticket`. Schema changes are in [supabase/migrations](supabase/migrations).

## n8n workflows
| Workflow | Trigger | What it does |
|---|---|---|
| WF-1 Knowledge base load | Manual Trigger (run by hand) | Deletes the old chunks of the same `source`, then splits the support handbook into sections, embeds them and stores them in `kb_documents` (10 sections, metadata `source`, `section`, `section_id`). Safe to re-run. |
| WF-2 Intake and triage (v1.2.7) | Webhook POST `/webhook/support-ticket` (Header Auth `X-Webhook-Secret`) | R1 order + email check (404 `ORDER_NOT_FOUND`, no ticket); inserts the ticket as `New` and answers the webhook with the number and the expected response time from its Config node; prompt-injection check first (hit -> `security_log`, Manual review, no AI draft); AI triage (department, sentiment + strength + confidence, urgency, language); handbook RAG: vector top 8 -> Cohere reranker -> best 4; AI draft that follows the handbook tone (section 7: first name, at most 150 words, signature "Екипът по поддръжка на HomeTech"), formal address, no handbook mention and no refund promise before approval; "Code - Normalize Dashes"; deterministic rules R6 (strong negative, regardless of the others) then R2-R5, R7, R8; updates the ticket. |
| WF-3 Reply and human approval (v1.1.4) | Execute Workflow Trigger with `ticket_id`, started by WF-2 node "Execute Workflow - Start Reply Flow" (Wait For Sub-Workflow Completion off, so WF-2 finishes without waiting for the email or the human) | Auto-answered (R2, R5 rejection, R7): sends the reply by email (Resend) and stores `final_reply` / `handled_by`. Waiting for approval / Manual review: Telegram request with rule, reason, summary and draft; Approve, Approve with edited text or Reject with edited reply; the status is updated only after a successful send. `example.*` test addresses are redirected to `delivered@resend.dev`. |
| WF-4 Daily manager report (extra) | Schedule Trigger, daily 08:00 Europe/Sofia | Report for the previous day: deterministic counts by status, department, urgency, open tickets and refunds, plus 4-6 AI summary bullets (Summarization Chain), emailed to the manager via Resend. |
| WF-9 Error Handler | Error Trigger (error workflow of WF-1 to WF-4) | Writes `error_log` (workflow, node, code, message, execution id and URL) and sends a Telegram notice. |

Exports and the pre-commit checks: see [n8n/README.md](n8n/README.md).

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
1. Node 20+, then `npm install`.
2. Create `.env.local` with the five names from the table above (see `.env.example`; values from the owner, never committed).
3. `npm run dev` and open http://localhost:3000 (redirects to `/bg`).
4. Without a live n8n: `node scripts/mock-n8n.mjs` (port 5679) and set `N8N_BASE_URL=http://127.0.0.1:5679` in `.env.local`; the mock answers like WF-2.
5. Checks: `npm run lint`, `npm run typecheck`, `npm run check:dashes`, `npm run build`, `npm run test:e2e` (Playwright + axe; `E2E_BASE_URL=http://localhost:3000` for a local server, production by default).

## Deploy
Production: https://smart-support-desk-nu.vercel.app - Vercel Git integration on `ekurtev/smart-support-desk`, every merge to `main` deploys to production; region fra1 via `vercel.json`. Environment variables are set in the Vercel project settings (names in the table above). `SUPABASE_SECRET_KEY` is marked Sensitive. Pull requests get a Preview deployment (behind Vercel Deployment Protection); merges to `main` only after the owner's go. Database changes are applied through the Supabase MCP and mirrored in `supabase/migrations`.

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
- **SQL injection:** the browser and the Next.js API never talk to the database. n8n writes through the Supabase API (PostgREST) with parameterised requests, so user text is never concatenated into SQL.
- **Prompt injection:** not blocked in the frontend or API on purpose - WF-2 detects it before any other AI step, logs it in `security_log` and routes the ticket to Manual review.
- **`security_log.original_text`** holds the *normalised* message: the API applies Unicode NFC, removes control and zero-width characters and collapses repeated whitespace before forwarding to n8n. This is deliberate - zero-width and control characters are a common way to hide injected instructions from humans and keyword filters, so stripping them makes detection more reliable. The trade-off is that the log is not a byte-exact copy of what the browser sent.
- **Abuse:** honeypot field, signed 2 s minimum fill time, best-effort in-memory rate limits: 30 requests / 10 min / IP on `/api/tickets` and on `/api/track`, plus 10 lookups / hour per email address on `/api/track`. Production option: Vercel Firewall rate-limit rules on both routes.
- **Form token:** it proves that the page was rendered at least 2 s earlier, but it has no maximum age and is not single-use (WCAG 2.2.3 No Timing: a customer may keep the form open as long as needed). It stops naive bots, not a scripted client that loads the page first - the rate limits cover that.
- **Headers:** CSP with per-request nonces, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options DENY.
- **Supabase:** RLS on every table, anon has no access, staff allowlist (`support_staff`), column-level UPDATE grant for `tickets.status` only. `track_ticket` is `SECURITY DEFINER` with an empty `search_path` and `EXECUTE` for `service_role` only. Security Advisor: no ERROR in the whole project.
- **Secrets:** only server-side env vars (`N8N_*`, `SUPABASE_SECRET_KEY`), modules that read them start with `import "server-only"`; n8n keys live in n8n Credentials; no secrets or test passwords in the repo.

## Accessibility
Target: WCAG 2.2 level AA, plus AAA 1.4.6 (contrast 7:1), 2.5.5 (target size 44x44 px) and 2.2.3 (no timing). Labels and help text on every field, errors announced politely and linked with `aria-describedby`, focus moves to the first error or to the result, skip link, `lang` per locale, no time limit on the forms, reduced motion respected. `npm run test:e2e` runs axe (WCAG 2.0-2.2 A/AA) on all public pages and form states: 18 of 18, 0 violations on production (see [docs/testing.md](docs/testing.md)). The statement is at [/bg/accessibility](https://smart-support-desk-nu.vercel.app/bg/accessibility).

## What we changed in the plan and why
Full list with reasons: [docs/corrections.md](docs/corrections.md). In short:
- Spec 1: expected response time from the n8n Config node (WF-2 answers before triage); plain hyphen only; bilingual bg/en; exact form fields with live validation; injection reaches n8n instead of being blocked in the API; honeypot, form token, rate limit, CSP; AI transparency, privacy and accessibility pages; error pages.
- Spec 2: image URL shown only as a safe http(s) link; public pages re-checked after the route-group move; priority order and a 13:30 checkpoint.
- Testing: two WF-2 fixes found by the test scenarios (no refund promise before approval; sentiment calibration), greeting and handbook wording fixes, Resend `example.*` redirect in WF-3.
- Final review (handbook compliance): the full-name greeting of WF-2 v1.1.5 deviated from handbook section 7; WF-2 v1.2.7 greets by first name, keeps replies to at most 150 words and uses the handbook signature (retest SD-000131).

## Own additions beyond the brief
Decided by the owner, not required by the brief:
- **Bilingual public site, Bulgarian and English**: UI, validation and error messages, expected response time, track page; replies follow the customer's language (Test 11 in [docs/testing.md](docs/testing.md)).
- **WCAG 2.2 AA** (plus AAA contrast, target size and no timing) with automated axe tests (`npm run test:e2e`).
- **AI transparency page** (EU AI Act, Art. 50) and a **privacy page**, linked from the form and the footer.
- **Custom 404 and 500 pages** in both languages, without technical details.
- **Plain-hyphen rule** for everything we write, enforced with `npm run check:dashes` and a dash normaliser in WF-2.
- **Email via Resend** from the support address with a Reply-To, so customers can answer the email.
- **Execution URL in every `error_log` row**, for a one-click jump to the failed n8n execution.

## Extras from section 4 of the brief
Telegram approvals and the live staff dashboard are core requirements (see above), not extras.

Section 4 extras:
- **Track a request** (`/bg/track`, `/en/track`) - see above.
- **Reranking** in WF-2: vector search top 8 (OpenAI embeddings in Supabase pgvector) -> Cohere reranker -> best 4 handbook sections for the draft ([screenshot](docs/evidence/n8n-reranker-execution.png), regression in [docs/testing.md](docs/testing.md)).
- **Daily manager report** (WF-4): every morning at 08:00 Europe/Sofia, counts for the previous day plus an AI summary, by email.

Bonus points from the brief:
- **Mobile-optimised client side:** single-column responsive layout, 16 px inputs (no zoom on iOS), touch targets of at least 44x44 px, `inputMode` / `autocomplete` / auto-uppercase on the fields, the staff table in a scrollable region. Checked by the owner on an iPhone: [form with live validation](docs/evidence/mobile-bg-form-validation.png), [track page (EN)](docs/evidence/mobile-en-track.png), [AI transparency page (EN)](docs/evidence/mobile-en-ai-transparency.png) (see [docs/testing.md](docs/testing.md)).
- **Specific error messages in the frontend:** a message per field while typing and on blur (empty, too short, invalid email with a "Did you mean ...?" hint, wrong order or request number format), and a fixed localized message per API code (order not found, too many requests, timeout, no connection, service unavailable), in Bulgarian and English.

## Limitations and next steps
- **Rate limit is per server instance** (in-memory). Enough for the PoC; production option: a Vercel Firewall rule on `/api/tickets` and `/api/track`.
- **Track a request: guessable numbers for a known email.** Ticket numbers are sequential (SD-000100, SD-000101, ...). Someone who knows a customer's email could try numbers to read that customer's status and reply. Mitigations in the PoC: the generic not-found message (no hint whether the number or the email was wrong), 30 lookups / 10 min per IP and 10 lookups / hour per email (in memory, per instance). Remaining risk: many IPs and several server instances raise that ceiling. Production fix: a Vercel Firewall rate-limit rule on `/api/track` and a random part in the public reference (for example SD-000123-K7QX), so numbers cannot be guessed.
- **Dashboard loads the latest 500 tickets.** The list, the filters and the open-ticket stats are computed in the browser from those rows, so with more than 500 tickets the stats undercount. Next step: open-ticket counts from a SQL view or function on the server, and paging for the list.
- **AI output varies between runs** (e.g. `answer_found_in_kb` on scenario 10); the decision is taken by deterministic rules, and anything sensitive goes to a human.
- **Refund amount for partial returns.** `orders` stores one product line and the order total, with no line items. When a customer returns part of an order (Test 01: one of two plugs), WF-2 records the whole order amount in `refund_amount_eur` and applies R2/R3 to it. A human adjusts the amount when the return is processed. Next step: an `order_items` table so the amount per returned item can be computed.
- **Leaked password protection is off.** Supabase's HaveIBeenPwned check needs the Pro plan, so the Security Advisor shows a WARN for it (no ERROR). Mitigation: sign-ups are disabled, so nobody can create an account with a weak or leaked password; staff accounts are created only by the owner in the Supabase dashboard, with long random passwords generated by a password manager. Next step on a paid plan: turn it on under Authentication > Sign In / Providers > Email.

## Test results
- The 10 test scenarios of the assignment, run against production: filled "Тестове" sheet in [EAIA_Izpit_Prilozhenia - results.xlsx](docs/EAIA_Izpit_Prilozhenia%20-%20results.xlsx) (columns "Резултат при мен" and "Съвпада?") - 10 of 10 match, Tests 02 and 04 after a correction in WF-2.
- Full evidence (tickets, corrections and retests, regressions, error handling, Track a request, Realtime, mobile, axe): [docs/testing.md](docs/testing.md); screenshots in [docs/evidence](docs/evidence).

## Code review and security review
All fix PRs are merged to `main` ([#5](https://github.com/ekurtev/smart-support-desk/pull/5)) and deployed to production.

**/code-review** (whole application, 2026-11-28): **0 critical, 2 warnings, 4 suggestions**; `npm audit` on production dependencies: 0 vulnerabilities.

| # | Finding | Outcome |
|---|---|---|
| Warning 1 | Ticket detail: the status dropdown kept its own value, so after a live status change a click on "Запази статуса" could silently restore the old status | Fixed in PR #5: the dropdown follows the live status until the agent picks a value |
| Warning 2 | `/api/track`: sequential ticket numbers can be guessed for a known email | Mitigated in PR #5 with a per-email limit (10 lookups / hour) next to the IP limit; remaining risk and the production fix under Limitations |
| Suggestion 1 | The dashboard computes stats from the latest 500 tickets | Documented under Limitations |
| Suggestion 2 | The client IP comes from `x-real-ip` / `x-forwarded-for` | Documented in `src/lib/server/rate-limit.ts`: trusted only behind Vercel |
| Suggestion 3 | 0 updated rows showed "no permission" | Fixed in PR #5: generic failure text |
| Suggestion 4 | The form token is reusable (no maximum age) | Documented under Security: by design (WCAG 2.2.3) |
| Extra | A dashboard tab went stale after hours (Realtime stopped delivering without an error) | Fixed in PR #5: the channel is rebuilt and the list refetched after the tab was hidden or offline, a 60 s watchdog refetch, reload or login page when the session changes user or signs out; verified in [docs/testing.md](docs/testing.md) |

**/security-review** (whole application on `main`, read-only, 2026-11-28): **0 HIGH / MEDIUM findings.** Controls checked:

| Area | Checked |
|---|---|
| Staff auth | `getClaims()` in `src/proxy.ts` and again in every staff page and server action; redirects only to fixed paths on the same site |
| Authorization (RLS) | RLS on all 6 tables, nothing for `anon`; read only for staff in `support_staff`; staff may update only `tickets.status`; users cannot add themselves to `support_staff`; n8n-only tables explicitly denied; Realtime follows the same rules |
| Database functions | `track_ticket`, `match_kb_documents` and `set_updated_at` not executable by public / anon / authenticated; `track_ticket` needs number + email and returns 5 fields |
| Public APIs | Same-origin check, JSON only, size limits, honeypot, HMAC form token (`timingSafeEqual`), strict zod schemas; one generic message for a wrong number or email; upstream errors logged as codes only, never forwarded |
| n8n call | URL and secret server-only, no redirects followed, timeout, response validated |
| Secrets | Read only in `server-only` modules, no `NEXT_PUBLIC_` secrets, publishable key only in the browser |
| XSS | No `dangerouslySetInnerHTML` / `innerHTML` / `eval`; user and AI text rendered as text; image links http(s) only; whitelisted back link and `?number=` |
| Headers and errors | Nonce CSP without `unsafe-eval` in production, HSTS, `X-Frame-Options: DENY`, nosniff; staff pages `no-store` + `noindex`; error pages show only a reference code |
| Injection via n8n | Customer input reaches Supabase only after format checks in Next.js and n8n; updates filter on database UUIDs; webhook behind Header Auth; no raw SQL |

Sign-ups are disabled in Supabase Auth (set in the dashboard and verified by the owner), so staff accounts exist only when the owner creates them; even a self-registered user would see no data because of RLS.

**Secret scan of the full git history:** gitleaks 8.30.1 over all branches and commits: **0 leaks**; a second pattern scan (`sk-`, `sb_secret_`, `re_`, JWTs, `Bearer`, secret env values) found only the UI label "Парола"; `.env.local` was never committed.
