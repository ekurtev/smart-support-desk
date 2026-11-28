# Specification 1 - database, public support form, API route, first deploy (plan v2)

## Context
This is the EAIA final exam, due 18:00 today (2026-11-28). HomeTech needs a PoC Smart Support Desk. Spec 1 delivers:
- the Supabase schema and seed
- a public bilingual support form, accessible to WCAG 2.2 AA
- a hardened server-side `/api/tickets` proxy to n8n
- legal and transparency pages
- docs
- a private GitHub repo with a PR
- the first Vercel (fra1) deploy

Spec 2 (the staff dashboard) and the n8n workflows come next. The schema already fits them.

Current state:
- The repo is empty. It has no commits; `docs/assignment/*` and `.mcp.json` are untracked.
- The Supabase MCP `supabase` (project asqapieguklbprkbnqtr) is connected.
  - `vector` 0.8.2 is installed in `extensions`.
  - Only `lc4_`/`lc5_`/`lc6_` objects exist. There are no public functions and no name collisions.
- `gh` is logged in as ekurtev. The repo doesn't exist yet, and the Vercel CLI isn't installed.

v2 applies the user's corrections 1-7. Each correction and its reason goes in `docs/corrections.md`.

## Decisions so far
- **Extra seed orders.** Both use eliankurtev@gmail.com and the name `Елиан Куртев`.
  - HT-10429: HT Plug Mini, today minus 4 days, EUR 24.90, Доставена (tests R2).
  - HT-10430: HT Cam Outdoor, today minus 10 days, EUR 149.00, Доставена (tests R3).
- **Deploy.** We use the Vercel Git integration. The user imports the repo and sets env vars. Once checks pass and the user says go, I merge the PR to main, and the production URL opens on the phone.
- **Expected response time.** n8n returns `ticket.expectedResponse` as fixed text in the request locale, taken from its Config node. WF-2 answers before AI triage, so tickets are inserted as `New` and every AI column is nullable. The frontend dictionary holds the fallback: "до 1 работен ден" / "within 1 business day".

## Brief cross-check: points needing the user's call (none contradicts the brief)
1. **formToken signing key.** A signed timestamp needs a server key. Proposal: derive it as `HMAC-SHA256(N8N_WEBHOOK_SECRET, "ssd-form-token-v1")`, so no new env var is needed. The alternative is a separate `FORM_TOKEN_SECRET` that the user creates.
2. **"No time limits" (AAA 2.2.3).** The token has a minimum age of 2 s and **no** maximum age. A form left open for hours still submits. Replay is limited by the rate limit only.
3. **Honeypot "silently reject".** A filled honeypot gets the generic `VALIDATION` response ("Запитването не може да бъде изпратено. Опитайте отново.") with no hint about the reason. n8n is not called, and the server logs a "bot" line without PII. A fake success was rejected because it would show a fake ticket number to a real person whose browser autofilled the field. The field also carries `tabIndex=-1`, `autoComplete="off"` and `aria-hidden`.
4. **Live validation (correction 3).**
   - While typing (300 ms debounce), errors are shown only once the field has been blurred once or a submit was tried. This avoids "too short" after the first keystroke, which is the usual accessible pattern.
   - Clearing an error as soon as the value is valid, and the success tick, are always live.
5. **CSP `'unsafe-eval'`.** It is needed by React in `next dev` only. Production CSP has no `'unsafe-eval'`, and the dev-only exception follows the Next docs pattern.
6. **Submission note ("Какво предавате").**
   - The repo must be "публично или споделено с менторите". It stays private, so before 18:00 the user adds the mentor as a collaborator, or flips it to public.
   - A test staff login and the `n8n/` exports are Spec 2 and later. I add an empty `n8n/` folder with a README now.
7. **Spec v1 said "UI text in Bulgarian".** Correction 2 makes the UI bilingual. The brief only requires replies in the customer's language, so there's no conflict. The staff dashboard stays BG.
8. **Normalisation and evidence.** Server-side normalisation strips zero-width and control characters before forwarding. `security_log.original_text` (written by n8n) therefore holds the normalised text. That makes obfuscated injections easier to detect, but it is not a byte-exact copy.

## 1. Docs and security baseline (first commit, on main)
- `docs/specs/spec-1.md` holds the spec, verbatim.
- `docs/plans/spec-1-plan-v1.md` and `-v2.md` hold the plan versions.
- `docs/corrections.md` lists correction 0 (expectedResponse / respond-before-triage) and corrections 1-7, each with its business reason.
- `.gitignore` covers the Next default plus:
  - `.env*` (with `!.env.example`)
  - `.vercel`, `*.tsbuildinfo`, `next-env.d.ts`
  - `.claude/settings.local.json`, `.claude/launch.json`
  - `test-results/`, `playwright-report/`
- `.claude/settings.json` denies `Read(./.env)`, `Read(./.env.*)`, `Read(./.env.local)`, `Read(./.env.production*)`, `Read(./.env.development*)` and `Read(./.vercel/**)`. This is the techcorp pattern.
- `.env.example` has names only: N8N_BASE_URL, N8N_WEBHOOK_SECRET, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
- `CLAUDE.md` holds the stack, the hard rules and the **updated API contract** below. The hard rules are:
  - Plain `-` everywhere.
  - Public text comes from the dictionaries only.
  - English docs and commits.
  - Secrets never get `NEXT_PUBLIC_`, server modules use `import "server-only"`, and env values are never printed or read.
  - Database changes go through MCP `apply_migration` only and are mirrored in `supabase/migrations/`.
  - Never touch `lc4_`/`lc5_`/`lc6_`.
  - Use `(select auth.uid())` in policies.
  - The browser never calls n8n or Supabase in Spec 1.
  - No `dangerouslySetInnerHTML`.
  - Do not block injection text in the frontend or API; n8n handles it.
  - Read `node_modules/next/dist/docs` before using Next APIs.
- `README.md` is a skeleton with the 9 required sections, plus a Security subsection covering:
  - SQL injection: the browser and the API never touch the DB; n8n writes through the parameterised Supabase API.
  - The headers, rate limit and bot checks.
  - The Vercel Firewall rate-limit rule as the production option.
  - The accessibility target.
- `scripts/check-dashes.sh` greps the whole repo for en and em dashes (U+2013, U+2014), excluding `node_modules`, `.next` and `docs/assignment`. It runs as `npm run check:dashes` and before every commit. Commit messages and PR bodies are checked too.
- `.mcp.json` is committed; it holds no secrets.
- Create the repo with `gh repo create ekurtev/smart-support-desk --private` and push main.

## 2. Database (Supabase MCP `apply_migration`, mirrored as `supabase/migrations/<version>_<name>.sql`)
Load `supabase-postgres-best-practices` first.

### 1. `ssd_core_tables`

**`orders`**
- `order_number text pk`, checked against `^HT-\d{5}$`
- `customer_name`
- `customer_email`, checked to be lowercase
- `product`
- `purchase_date date`
- `amount_eur numeric(10,2) >= 0`
- `delivery_status`
- `created_at`

**`tickets`**
- `id uuid pk default gen_random_uuid()`
- `ticket_number text unique not null default 'SD-' || lpad(nextval('tickets_number_seq')::text, 6, '0')`, with the sequence starting at 100
- `created_at`, and `updated_at` maintained by trigger `set_updated_at()` (`set search_path = ''`)
- `order_number`, a foreign key to orders, indexed
- `customer_name`, `customer_email`, and `message` (checked to 1-2000)
- `image_url`
- `language` (detected by AI)
- **`ui_locale` text null, checked to `bg`/`en`**
- `department`, checked against the 5 values, null allowed
- `sentiment`: Positive, Neutral or Negative, null allowed
- `sentiment_strength` and `sentiment_confidence`: 0-1
- `urgency`: Low, Medium or High, null allowed
- `ai_summary`, `ai_draft_reply`, `final_reply`
- `refund_requested`, `refund_amount_eur`, `defect_reported`, `answer_found_in_kb`
- `policy_rule`
- `status`: not null, default `New`, checked against the 7 values
- `status_reason`, `handled_by`, `ai_raw jsonb`
- indexes on `status` and on `created_at desc`

**`security_log`**
- `id`, `created_at`
- `source_field`, `original_text`, `reason`, `detector`, `score`
- `order_number`, with no foreign key
- `ticket_id`: a nullable foreign key to tickets, `on delete set null`, indexed

**`error_log`**
- `id`, `created_at`
- `workflow_name`, `node_name`, `error_code`, `error_message`
- `execution_id`, `execution_url`
- `payload jsonb`

**`support_staff`**
- `user_id uuid pk`, a foreign key to `auth.users`, `on delete cascade`
- `email`: unique, lowercase
- `role`: `agent` or `manager`
- `created_at`

### 2. `ssd_kb_vector_store`

**`kb_documents`**
- `id bigint identity pk`
- `content`
- `metadata jsonb default '{}'`
- `embedding extensions.vector(1536)`
- `source` and `section`: `generated always as (metadata->>'…') stored`
- an HNSW index on `vector_cosine_ops`
- a btree index on `source`

**`match_kb_documents(query_embedding vector(1536), match_count int default null, filter jsonb default '{}')`**
- returns `(id, content, metadata, similarity)`, where `similarity = 1 - (embedding <=> query_embedding)`
- filters with `where metadata @> filter`, orders by distance and applies `limit match_count`
- is `plpgsql stable` with `set search_path = public, extensions`
- execute is revoked from public, anon and authenticated, and granted to service_role
- in n8n: table `kb_documents`, query name `match_kb_documents`

### 3. `ssd_rls_grants_realtime`
- RLS is on for all 6 tables.
- Revoke all privileges on the tables and the sequence from anon and authenticated.
- Revoke execute on `set_updated_at` from public, anon and authenticated.
- `support_staff`: select is granted to authenticated. A user can read only their own row, via `user_id = (select auth.uid())`.
- `tickets` and `orders`: select is granted to authenticated. The policy is `exists (select 1 from support_staff s where s.user_id = (select auth.uid()))`, the LC6 pattern, with no definer helper.
- `tickets`: `grant update (status)` to authenticated, with the same staff check in both `using` and `with check`.
- `kb_documents`, `security_log`, `error_log`: restrictive deny policies (`using (false) with check (false)`) for anon and authenticated.
- `alter publication supabase_realtime add table public.tickets;`

### 4. `ssd_seed_orders`
- The 8 xlsx orders, with dates `current_date - 5/12/45/3/20/8/2` and `(current_date - interval '30 months')::date` for HT-10424.
- HT-10429 and HT-10430.
- `on conflict do nothing`.

### 5. Verify
- `list_tables` with verbose output.
- SQL checks of the seed dates, `pg_policies`, `information_schema.column_privileges` and publication membership.
- `get_advisors` for security and performance, with the raw result shown to the user.
  - New objects must be clean.
  - Project-wide Auth findings are reported separately.

## 3. Next.js app (branch `spec-1-foundation`)

### Scaffold and config
- Run `create-next-app@latest` with TS, App Router, Tailwind v4, ESLint, `src/` and `@/*` (expected: Next 16.x, React 19).
- Add `zod` and `server-only`.
- Dev dependencies: `@playwright/test` and `@axe-core/playwright`.
- Read the Next docs on i18n routing, `proxy.ts` (the Next 16 name for middleware), CSP nonces, `not-found`/`error`/`global-error` and route handlers before coding.
- `vercel.json` sets `{"framework":"nextjs","regions":["fra1"]}`. `next.config.ts` sets `poweredByHeader: false` and the static security headers:
  - HSTS `max-age=63072000; includeSubDomains; preload`
  - nosniff
  - Referrer-Policy `strict-origin-when-cross-origin`
  - Permissions-Policy (camera, microphone, geolocation and payment off)
  - X-Frame-Options DENY

### `src/proxy.ts`
1. Per request, generate a nonce and set the CSP:
   - `default-src 'self'`
   - `script-src 'self' 'nonce-X' 'strict-dynamic'`, with `'unsafe-eval'` only in dev
   - `style-src 'self' 'nonce-X'`, with a fallback per the docs if Next or Tailwind need it
   - `img-src 'self' data: blob:`, `font-src 'self'`
   - `connect-src 'self' https://asqapieguklbprkbnqtr.supabase.co wss://asqapieguklbprkbnqtr.supabase.co`
   - `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`, `object-src 'none'`, `upgrade-insecure-requests`
2. Handle locales:
   - Paths without a locale redirect to `/bg/...`, or to `/en/...` when Accept-Language prefers English over Bulgarian.
   - `/api`, `_next` and static files are excluded.

### i18n
- `src/i18n/config.ts` defines `locales = ["bg","en"]` and `defaultLocale = "bg"`.
- `src/i18n/dictionaries/{bg,en}.ts` hold every public string, typed so that `en` must match the keys of `bg`.
- `getDictionary(locale)` is server-side. A client provider passes the form slice down.

### Routes (`src/app/[locale]/` is the root layout)
- `layout.tsx` sets `<html lang>` per locale and `generateStaticParams`.
  - Metadata comes from the dictionary, with `alternates.languages` hreflang (bg, en, x-default).
  - The layout contains the skip link, header with the language switcher (same path, other locale, `hreflang`/`lang` on the link) and footer.
  - Landmarks: `header`, `main#main`, `footer`.
- `page.tsx` holds the h1, the intro and `<SupportForm/>`.
  - The server renders the `formToken` (`issuedAt.hmac`).
  - The page is dynamic anyway because of the nonce CSP.
- `ai-transparency/page.tsx` follows the structure of encorp.ai/bg/ai-transparency (only the structure is read; the text is our own). Sections:
  - why we publish this (Article 50 of the EU AI Act)
  - where AI is used, as a table: triage (department, sentiment, urgency), draft reply from the handbook, manipulation check, and a human-review column for each
  - what this means for you, including that refunds, warranty and exceptions are decided by rules and people
  - the AI systems behind it: third-party general-purpose models through our automation platform; we are a deployer, not a provider
  - human oversight and responsibility
  - changes, with the last-changed date
  - contact
- `privacy/page.tsx` covers:
  - the data collected: name, email, order number, message
  - the purpose and legal basis: contract and pre-contract, Art. 6(1)(b), plus legitimate interest for security logs
  - retention: until the pilot ends
  - processors: Vercel (hosting), Supabase (database), our n8n host (automation), the AI model provider (OpenAI) and Google Gmail (email)
  - the user's rights: access, correction, deletion
  - contact
  - "no tracking cookies, no analytics, so no cookie banner"
- `accessibility/page.tsx` is the accessibility statement: the AA target, the AAA criteria met, known limitations and a feedback contact.
- `[...rest]/page.tsx` calls `notFound()`.
- `not-found.tsx` is bilingual via the locale.
- `error.tsx` (client) and `src/app/global-error.tsx` show:
  - a calm message
  - a "Try again" button (`reset()`)
  - a home link
  - the support email
  - only `error.digest` as a reference id, never the message or the stack
- `global-error` shows BG and EN together because it has no locale context. Check the Next 16 docs for `global-not-found`.
- Footer on every page: HomeTech ООД, support@hometech.example, +359 2 000 0000, Mon-Fri 09:00-18:00, links to AI transparency, privacy and accessibility, and © year.

### Shared validation (`src/lib/shared/ticket-schema.ts`)
- A factory `ticketSchema(messages)`, built with zod `strictObject`, so that client and server get localized messages from the same schema.
- `name`: NFC, 2-100 characters, matching `^[\p{Script=Latin}\p{Script=Cyrillic}\p{M}][\p{Script=Latin}\p{Script=Cyrillic}\p{M} '\-]*$`u.
- `email`: trimmed, lowercased, valid email, max 254.
- `orderNumber`: trimmed, uppercased, `^HT-\d{5}$`.
- `message`: 10-2000 characters after normalisation. It is rejected if it is only whitespace, only links, or contains more than 3 links.
- `locale`: `bg` or `en`.
- `website`: must be empty.
- `formToken`: a string.
- `normalize()`:
  - applies NFC
  - strips control characters (except `\n`) and zero-width characters (U+200B-U+200D, U+2060, U+FEFF)
  - collapses repeated spaces and tabs, and runs of 3 or more newlines down to 2
  - trims
- `emailTypoHint(email)` maps gmial.com, gmai.com and gmal.com to gmail.com, yaho.com to yahoo.com, and abv.gb to abv.bg.
- Error codes: `VALIDATION | ORDER_NOT_FOUND | RATE_LIMITED | INTERNAL`.

### `src/components/SupportForm.tsx` (client)
- Exactly 4 visible fields plus the hidden honeypot `website` and the hidden `formToken`.
- Validation runs as the user types (300 ms debounce) and on blur; see cross-check point 4 for when errors show.
- A success tick on valid fields, with a text alternative.
- On submit, focus moves to the first invalid field.
- The "Did you mean ...?" email hint is a button that applies the fix.
- The order number is uppercased as the user types. Help text says the number is in the order confirmation email.
- ORDER_NOT_FOUND highlights both the order number and the email.
- The message counter turns to a warning at 1800.
- Errors are tied with `aria-describedby`/`aria-invalid` and announced through `aria-live="polite"`.
- Loading state:
  - a disabled button with a spinner (`motion-reduce` respected)
  - the text "may take up to a minute"
  - the client aborts after 65 s
- Above the submit button: an AI processing note with a link to `/[locale]/ai-transparency`. Under the form: a short privacy note.
- The success card shows:
  - the ticket number
  - the expected response time (from n8n or the dictionary fallback)
  - "you will receive the answer by email"
  - the working hours, Mon-Fri 09:00-18:00
  - a "New request" button
- On success, focus moves to the card heading.

### Server side
- `src/lib/server/form-token.ts`: issue and verify `issuedAt.hmac` with constant-time compare. The minimum age is 2 s and there is no maximum (point 1/2).
- `src/lib/server/rate-limit.ts`: in-memory sliding window, 30 requests per 10 minutes per IP, taken from `x-real-ip` or the first `x-forwarded-for`. It is best-effort per instance.
- `src/lib/server/n8n.ts`, adapted from techcorp `lib/server/n8n.ts`:
  - `server-only`, env vars trimmed
  - POST to `${N8N_BASE_URL}/webhook/support-ticket` with `X-Webhook-Secret`, `{name, email, orderNumber, message, locale}`, `AbortSignal.timeout(55_000)` and `no-store`
  - logs only the error name and HTTP status
  - upstream codes map only to known codes; anything else becomes INTERNAL
  - on success, `ticket.number` must match `^SD-\d{6,}$`, and `expectedResponse` must be a string of at most 120 characters, otherwise the dictionary fallback is used
- `src/app/api/tickets/route.ts`:
  - `maxDuration = 60`; POST only, so other methods get 405
  - same-origin check: the Origin header must equal the request origin, otherwise 403 INTERNAL
  - Content-Type `application/json`, otherwise 415
  - body limited to 8 KB, otherwise 413
  - rate limit, otherwise 429 RATE_LIMITED
  - JSON parse and locale pick-up: the locale defaults to bg for error messages if invalid
  - honeypot check (point 3)
  - token check: if submitted too fast, VALIDATION with "Моля, изчакайте момент и опитайте отново"
  - zod validation, returning VALIDATION with the first localized issue
  - the n8n call
  - every response uses the `{ok:false, code, message}` shape with messages in the request locale, and `Cache-Control: no-store`
  - never returns raw upstream errors, stacks or the URL
- `scripts/mock-n8n.mjs` is an optional local fallback only and is documented in the README.

### Accessibility (WCAG 2.2 AA in full, plus AAA 1.4.6, 2.5.5, 2.2.3)
- The palette is chosen for at least 7:1 text contrast, checked against the hex values.
- All interactive targets are at least 44x44 px.
- One h1 per page and a visible `focus-visible` ring.
- Keyboard-only flow works.
- Inputs use 16 px.
- Usable at 200% zoom and 320 px width.
- `prefers-reduced-motion` is respected.

## 4. Env, Git, PR and deploy
- **Env:** I don't create `.env.local` or a secret, and never read env files. I give the user the command `cp .env.example .env.local` and stop until they confirm they filled it in. They fill:
  - `N8N_BASE_URL=https://n8n.eliankurtev.com`
  - the existing Header Auth secret
  - the Supabase URL and publishable key; I provide these values from MCP `get_publishable_keys` because they are public
- Commit in stages on `spec-1-foundation`, running `check:dashes`, lint and typecheck before each commit. Then push and open the PR (English, plain `-`, attribution line), followed by `get_status`/`bind_pr`.
- The user imports the repo in Vercel and sets the 4 env vars. On the user's go, I merge the PR, and the user opens production on the phone.
- The user documents or sets the Vercel Firewall rate-limit rule as the production option.

## Verification
- `npm run build`, `npm run lint`, `npx tsc --noEmit` and `npm run check:dashes` all pass.
- API checks with curl against `npm run dev` and the real n8n webhook once WF-2 is imported (mock before that):
  - 200 ok
  - 400 VALIDATION in bg and in en
  - 404 ORDER_NOT_FOUND (HT-10428 with the wrong email)
  - 429 after 30 requests
  - 403 for a bad Origin
  - 415, 413 and 405
  - honeypot and too-fast token
  - timeout gives 504
  - a garbage upstream response gives 502
  - no n8n URL in any body
  - injection text (scenario 9) passes through to n8n unblocked
- Browser pane, mobile preset, on /bg and /en:
  - inline errors, the hint, the counter, loading and the success card
  - the language switcher keeps the path
  - `/` redirects by Accept-Language
  - 404 and 500 pages
  - **no CSP errors in the console**
  - the Network tab shows only `/api/tickets`
- Playwright + axe on /bg, /en, the error state and the success state (n8n response mocked via `page.route`) must show 0 violations. If the setup takes more than 10 minutes, I fall back to a manual WCAG checklist and say so.
- DB checks:
  - anon select is denied
  - as a non-staff authenticated user (`set local role` plus jwt claims), zero rows come back
  - an update of a column other than status is denied
  - rollback afterwards
  - the `get_advisors` security result is shown to the user
- `git ls-files` contains no `.env*` except `.example`.
- After deploy, `curl -I` on production shows the headers, and the form works on the phone.
