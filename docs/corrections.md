# Corrections to the Claude Code plan

Every correction the product owner made to a Claude Code plan, with the business reason. Newest at the bottom.

## Specification 1

### Correction 0 - expected response time comes from n8n, before triage
- **Plan said:** the route shows the expected response time (option: urgency-based text from n8n).
- **Changed to:** n8n returns `ticket.expectedResponse` as fixed text from its Config node, in the request locale. The frontend falls back to "до 1 работен ден" / "within 1 business day".
- **Why:** WF-2 answers the webhook *before* the AI triage so the customer is not kept waiting, so urgency is not known yet when the ticket number is returned. Consequence: tickets are inserted as `New` and every AI column is nullable.

### Correction 1 - plain hyphen everywhere
- **Changed to:** only "-" (never en or em dashes) in all text we produce: UI in both languages, validation and API messages, docs, README, CLAUDE.md, commit messages, PR descriptions and code comments. `npm run check:dashes` scans the whole repo (except node_modules, .next and docs/assignment) and runs before every commit.
- **Why:** one consistent style in everything customers and mentors read.
- **Exception (owner, during testing):** `n8n/EXAM - WF1 - Knowledge Base Load.json` is excluded from `check:dashes` because it holds the support handbook verbatim from the assignment (like `docs/assignment`). All other n8n exports are checked, and WF-2 normalises dashes in every AI reply ("Code - Normalize Dashes").

### Correction 2 - bilingual site, Bulgarian (default) and English
- **Changed to:** locale routes /bg and /en; "/" redirects by Accept-Language (default bg); language switcher that keeps the page; `<html lang>` and hreflang per locale; all public text from one dictionary per locale; the form sends `locale` to /api/tickets, the API answers in that locale and forwards it to n8n; new nullable column `tickets.ui_locale`. Staff dashboard may stay Bulgarian.
- **Why:** HomeTech sells across the EU; customers who do not read Bulgarian (e.g. Anna Schmidt in the test data) must be able to use the form.

### Correction 3 - form fields and dynamic validation
- **Changed to:** exactly the four fields from the brief (no phone). Validation while typing (debounced 300 ms) and on blur, errors cleared as soon as the value is valid, success tick, focus to the first invalid field on submit. One zod `strictObject` schema on client and server, server is the source of truth. Rules: name 2-100 letters (Cyrillic/Latin), spaces, hyphen, apostrophe; email lowercased, max 254, "Did you mean...?" hint for common domain typos; order number auto-uppercase, format HT-12345, help text; message 10-2000 with a warning from 1800; server-side normalisation (NFC, strip control and zero-width characters, collapse whitespace; reject whitespace-only, link-only or more than 3 links).
- **Why:** clear errors for empty fields, invalid email and wrong order number are required by the brief, and live feedback is faster on a phone.
- **Agreed detail:** while typing, an error is shown only after the field was left once or a submit was attempted (no "too short" after the first keystroke); clearing an error and the success tick are always live.

### Correction 4 - security of the form and the API
- **Changed to:** prompt-injection text is NOT blocked in the frontend or API - it must reach n8n, be logged in security_log and go to Manual review (test scenario 9). No database access from browser or API (n8n uses the parameterised Supabase API). No HTML rendering of user input. Honeypot + 2 s minimum fill time with a signed timestamp. In-memory rate limit 30 requests / 10 min / IP with `RATE_LIMITED`. POST only, JSON only, 8 KB max, same-origin Origin check, no-store. Full CSP with nonces (no `unsafe-eval` in production), HSTS and the other security headers. No generated secrets and no `.env.local` created by Claude - the owner creates it. Mock n8n only as an optional fallback.
- **Why:** the brief requires injection attempts to be detected and logged by the workflow, not silently dropped; bots and abuse must not burn AI credits; secrets stay with the owner.
- **Agreed details:** the form-token key is derived from `N8N_WEBHOOK_SECRET` (HMAC with a fixed label, no new env var); the token has a 2 s minimum age and no maximum age (WCAG 2.2.3 No Timing); a filled honeypot gets the generic VALIDATION message and n8n is not called (a fake success could show a fake ticket number to a real person whose browser autofilled the field); `'unsafe-eval'` only in `next dev`.

### Correction 5 - transparency, privacy and footer
- **Changed to:** bilingual /ai-transparency (EU AI Act Art. 50 structure) and /privacy pages, AI note above the submit button, privacy note under the form, working hours on the success card, footer on every page with company data, links and copyright.
- **Why:** EU AI Act Article 50 transparency and GDPR - customers must know their request is processed with AI and how their data is used; a customer writing at night must not expect an instant human answer.

### Correction 6 - accessibility
- **Changed to:** WCAG 2.2 AA in full plus AAA 1.4.6 (contrast 7:1), 2.5.5 (targets 44x44 px) and 2.2.3 (no timing); skip link, landmarks, one h1, visible focus, keyboard use, aria-describedby/aria-invalid/aria-live, reduced motion, 200% zoom, 16 px inputs; bilingual accessibility statement; axe (Playwright) with 0 violations, or a manual checklist if setup takes more than 10 minutes.
- **Why:** customers on phones and with disabilities must be able to file a request; the European Accessibility Act applies to e-commerce in the EU.

### Correction 7 - error pages
- **Changed to:** bilingual 404 and 500 (error.tsx + global-error.tsx) with a calm message, Try again, home link and support email; the 500 page shows only the Next.js error digest as a reference id.
- **Why:** customers must never see stack traces or internal messages, but need something to quote to support.

### Correction 8 - execution order and checkpoints
- **Changed to:** (1) baseline commit, then database migrations and seed first, with a "DB ready" checkpoint (list_tables + get_advisors security) so the owner can import the n8n workflows; (2) API route, form (bg + en) and error pages, then PR and Vercel deploy; (3) only if the core works: legal pages polish, accessibility statement, Playwright + axe - and if past 12:45, stop and ask first. Advisors: report every ERROR-level security finding in the whole project, not only for new objects. README > Security states that `security_log.original_text` holds the normalised message and why.
- **Why:** the staff dashboard (Specification 2) must also work end to end by 14:00 (the brief's 14:00 rule), and the brief says the Security Advisor must show no errors for the project.

## Specification 2

### Decisions taken with the owner before plan v1
- Accounts: fictitious `agent@hometech.example` (agent, mentor login) and `no-access@hometech.example` (signed in, not staff), plus the owner as manager. Allowlist rows are inserted with MCP `execute_sql` and not committed, so the mentor login stays out of the repo.
- Playwright + axe and the Spec 1 polish run at the end of Spec 2.

### Correction S2-1 - image link in the ticket detail
- **Changed to:** show `image_url` when present as a plain link (`target="_blank"`, `rel="noopener noreferrer"`), "Няма" when empty; only http(s) URLs become links; never rendered as `<img>`.
- **Why:** the optional photo feature may fill `image_url`; a plain link avoids loading untrusted images inside the staff dashboard and blocks `javascript:` or other schemes.

### Correction S2-2 - re-check the public site after the route-group move
- **Changed to:** after moving the public pages into `(public)`, re-check /bg, /en, the three legal pages, a 404 path and the form submit before starting the staff pages.
- **Why:** the public form is already live; the refactor must not change public behaviour.

### Correction S2-3 - priority order and checkpoint
- **Changed to:** if anything blocks: login + RLS, then live list + stats, then detail + status change, then polish. Stop and report at 13:30 if the production Done-when checks have not passed.
- **Why:** the brief's 14:00 rule - the whole main flow must work end to end before extras.

## Final review

### Correction F-1 - reply tone must follow handbook section 7
- **Found:** during the final review, by comparing the replies with the support handbook. Section 7 ("Тон на комуникация") says: address the customer by first name, replies up to 150 words, signature "Екипът по поддръжка на HomeTech".
- **Was:** WF-2 v1.1.5 greeted with the full name and no title ("Здравейте, Десислава Маринова,") - a fix for the earlier title / gender guessing (regression of Tests 06 and 10), but it no longer matched the handbook.
- **Changed to:** WF-2 v1.2.7 - greeting with the first name only, no title and no gender guessing ("Здравейте, Елиан,"), at most 150 words, the handbook signature (translated only when the reply is not in Bulgarian); formal "Вие" / "Sie" stays.
- **Why:** the handbook is the source of truth for the reply style, the same as for the facts (RAG); mentors compare the replies with it.
- **Retest:** SD-000131, see [testing.md](testing.md) "Handbook compliance".
