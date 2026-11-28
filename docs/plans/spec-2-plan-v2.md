# Specification 2 - staff dashboard (Supabase Auth, RLS, Realtime) - plan v2

> v2 = v1 approved with owner corrections S2-1 (image_url link), S2-2 (re-check public pages after the route-group move), S2-3 (priority order and 13:30 checkpoint).

## Context
HomeTech's support agents need a live, staff-only dashboard: a ticket list that updates when n8n inserts or updates tickets, stats of open tickets, a ticket detail with the AI triage and policy decision, and a status change. The brief (Stage 1 "служебно табло", Stage 4) requires email sign-in with Supabase Auth, access only for approved staff guaranteed by RLS, Realtime, filters by status / department / urgency, highlighted urgent tickets, and stats by department and urgency. The schema from Spec 1 already supports this:
- `support_staff` allowlist
- staff-only SELECT on tickets and orders
- `GRANT UPDATE (status)`
- tickets in `supabase_realtime`
- the nonce CSP already allows the Supabase https and wss origins

Spec 2 adds no schema change. It is 11:46 now. The brief's 14:00 rule applies: form, n8n, database and dashboard must work end to end by then.

## Decisions (user answers)
- **Accounts.** The owner creates them in the Supabase dashboard with Auto Confirm on. I never see or print a password.
  - `agent@hometech.example`: role `agent`, the mentor test login.
  - `no-access@hometech.example`: signed in but not in `support_staff`. It proves RLS.
  - `eliankurtev@gmail.com`: role `manager`, for the owner.
- **Allowlist rows.** I look up the user ids by email with MCP `execute_sql` and insert them with `execute_sql`, as data and not a committed migration. That keeps the mentor login out of the repo, per the spec.
- **axe.** Playwright + axe and the Spec 1 legal-page polish run at the end of Spec 2, after the Done-when checks pass on production. If it is past 14:00 I ask first.

## Owner corrections (v2)
- **S2-1:** the ticket detail shows `image_url` when present as a plain link (`target="_blank"`, `rel="noopener noreferrer"`), and "Няма" when it is empty. Only `http:`/`https:` URLs are rendered as a link; any other scheme is shown as text "Невалиден адрес". It is never rendered as `<img>`.
- **S2-2:** after moving the public pages into `(public)`, re-check `/bg`, `/en`, `/bg/ai-transparency`, `/bg/privacy`, `/bg/accessibility`, a 404 path and the form submit (local mock) before starting the staff pages. Public behaviour must stay identical.
- **S2-3:** if anything blocks, the priority is login + RLS, then live list + stats, then detail + status change, then polish. At 13:30, stop and report if the production Done-when checks have not passed yet.

## Points for the owner (my defaults, none contradicts the brief)
1. **Enum labels.** Status, department, urgency and sentiment are stored in English as the brief defines them (R1-R8, Appendix В). The dashboard shows Bulgarian labels, e.g. `Waiting for approval` becomes "Чака одобрение". The detail page also shows the English system value next to the status so mentors can compare with the test sheet.
2. **Manual "Approved & sent".** All 7 statuses can be set, as the spec says. Setting "Approved & sent" by hand does **not** send an email, because only WF-3 sends. The status select shows a short hint saying so.
3. **Stats ignore the filters.** The stats count all open tickets. Tickets still in triage, with department or urgency null, are counted as "Без отдел" / "Неопределена".
4. **Detail view is a route** (`/bg/staff/tickets/SD-000123`) rather than a side panel. It is deep-linkable, works with the back button, and is simpler to make accessible on a phone. The "Назад" link keeps the list filters.
5. **Test tickets.** The Realtime test inserts tickets by SQL with the message prefixed `[TEST]`. After verification I ask before deleting them.

## 0. Docs
- `docs/specs/spec-2.md` holds the spec verbatim.
- `docs/plans/spec-2-plan-v1.md`, and later versions, hold the plans.
- `docs/corrections.md` gets the owner's corrections under "Specification 2".

## 1. Owner: Supabase Auth setup (exact clicks)
1. Supabase dashboard, project `asqapieguklbprkbnqtr`: **Authentication > Sign In / Providers**. Turn **"Allow new users to sign up"** OFF and keep **Email** enabled. Save.
2. **Authentication > URL Configuration**: set **Site URL** = `https://smart-support-desk-nu.vercel.app`.
3. **Authentication > Users > Add user > Create new user**: enter the email and a password you choose, tick **Auto Confirm User**, and click **Create user**. Do this 3 times, once per account above.
4. Tell me when it's done. I then run `select id, email from auth.users where email in (...)` and `insert into public.support_staff (user_id, email, role) ...` for agent and manager only. no-access gets no row.

## 2. Dependencies and Supabase clients
- `npm install @supabase/ssr@0.12.7 @supabase/supabase-js@2.119.2`.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are already in `.env.local` and Vercel. No other key is used.
- `src/lib/supabase/config.ts`: reads both public vars and throws a clear error if one is missing.
- `src/lib/supabase/server.ts`: `server-only`; `createServerClient` with the `cookies()` getAll/setAll from `next/headers`, following the Supabase SSR guide.
- `src/lib/supabase/browser.ts`: a singleton `createBrowserClient`.
- `src/lib/server/staff-auth.ts`: `requireUser()` and `getStaff()`.
  - `auth.getClaims()` runs on the server; no claims redirects to `/bg/staff/login`.
  - The `support_staff` own-row select runs through RLS.
  - Every staff page and server action calls these.

## 3. Routing and layouts (restructure the Spec 1 routes into route groups)
- `src/app/[locale]/layout.tsx` becomes the root only: `<html lang>`, body, skip link and `connection()`.
- `src/app/[locale]/(public)/layout.tsx` takes the current public header, language switcher and footer. Move `page.tsx`, `ai-transparency`, `privacy`, `accessibility`, `[...rest]` and `not-found.tsx` in unchanged; the URLs stay the same.
- `src/app/[locale]/staff/`, Bulgarian only:
  - `layout.tsx`: staff header (HomeTech Поддръжка - служебен панел, the user's email and the "Изход" button), `robots: noindex, nofollow`, and a redirect to `/bg/staff` if the locale is not `bg`.
  - `login/page.tsx`
  - `page.tsx` (dashboard)
  - `tickets/[number]/page.tsx`
  - `actions.ts`
  - `not-found.tsx`
- `src/proxy.ts` keeps the locale redirect and the nonce CSP, and adds:
  - `/en/staff...` redirects to `/bg/staff...`.
  - For `/bg/staff/**`, it runs the Supabase `updateSession` pattern: `createServerClient` on the request and response cookies, then `getClaims()`. The cookies are copied onto the response that carries the CSP request headers.
  - No claims and not on `/bg/staff/login` redirects to `/bg/staff/login`. Claims while on login redirects to `/bg/staff`.
  - Supabase work runs only on staff paths, so the public pages are unchanged.
- `next.config.ts` adds headers for `/:locale/staff/:path*`: `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store`. I'll verify with curl; if Next overrides Cache-Control on dynamic pages, the proxy sets it instead.
- Nothing on the public site links to the staff pages.

## 4. Server actions (`src/app/[locale]/staff/actions.ts`, `"use server"`)
- **`signIn(prev, formData)`**
  - zod validates the email and a password of 1-200 characters, and never logs either.
  - It calls `signInWithPassword`.
  - A 429 / `over_request_rate_limit` / `over_email_send_rate_limit` error shows "Твърде много опити за вход. Изчакайте няколко минути и опитайте отново."
  - Every other error shows "Грешен имейл или парола". Success redirects to `/bg/staff`.
- **`signOut()`**: calls `auth.signOut()` and redirects to `/bg/staff/login`.
- **`updateTicketStatus(ticketId, status)`**
  - Calls `requireUser()`, then zod checks a uuid and the 7-status enum.
  - Runs `.from('tickets').update({ status }).eq('id', ticketId).select('id,status,updated_at')` with the **user's session**, so RLS and the column grant decide.
  - 0 rows returns `{ok:false, message:"Нямате права да промените това запитване."}`. A DB error returns a generic message.
  - The return is `{ok:true, ticket}`.
- Next server actions already reject cross-origin POSTs (Origin vs Host check).

## Build order (S2-3 priority)
1. Docs, then the route-group move, then **re-check the public pages** (S2-2), then commit.
2. Supabase clients, proxy session refresh, login, sign-out, the "Нямате достъп" gate, then RLS checks, then commit.
3. Live list, stats, filters and URL params, then commit.
4. Detail page, status change and the `image_url` link, then commit, PR and deploy after the owner's go.
5. Polish, then Playwright + axe.

## 5. Login page (`/bg/staff/login`)
- Email and password fields with labels, `autocomplete="username"` / `"current-password"`, 16 px inputs and 44 px targets.
- `useActionState` drives a pending state and an error in `aria-live="polite"`.
- There is no sign-up link and no "forgot password" (sign-ups are off; the owner manages users).

## 6. Dashboard (`/bg/staff`)
- **Server**
  - `getStaff()`. If the user is not staff, render "Нямате достъп" ("Профилът ви не е одобрен за служебния панел. Свържете се с мениджъра.") plus "Изход", and run no ticket query. RLS would return 0 rows anyway.
  - If staff: select the list columns (no `ai_raw`), `order('created_at', desc)`, `limit(500)`, then render `<StaffDashboard initialTickets>`.
- **Client `src/components/staff/StaffDashboard.tsx`**
  - `useLiveTickets` (`src/components/staff/use-live-tickets.ts`):
    - Uses the browser client. Calls `await supabase.realtime.setAuth()`, then subscribes `channel('staff-tickets').on('postgres_changes', {event:'*', schema:'public', table:'tickets'})`.
    - INSERT adds a ticket; UPDATE replaces it by id.
    - Status follows the channel events: `SUBSCRIBED` shows "на живо", connecting shows "Свързване...", and `CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED` shows "Няма връзка - опитваме отново".
    - It retries with backoff (1, 2, 5, 10, 30 s) and also on `online` and `visibilitychange`.
    - After each re-subscribe it refetches the list, so missed events are not lost.
  - A polite `aria-live` region announces "Ново запитване SD-000123 - Спешно" or "SD-000123: статус Затворено" without moving focus.
  - **Stats**: two cards, "Отворени по отдел" and "Отворени по спешност".
    - Open means status not in Closed, Approved & sent or Rejected. This definition goes in CLAUDE.md.
    - The cards update from the same live state.
  - **Filters**: labelled selects for status, department and urgency (each with "Всички") and a search box for ticket number, customer or order number with a 300 ms debounce.
    - They are kept in URL params (`?status=&department=&urgency=&q=`) through `router.replace(..., {scroll:false})`, so they survive a refresh.
    - A result count is announced politely.
  - **Sort**: High urgency first, then newest.
  - **Table**
    - `<caption>` and `th scope="col"`.
    - Columns: ticket number (link to detail), created (Europe/Sofia), customer, order, department, urgency, sentiment, status, policy rule.
    - High urgency rows get a red-50 background, a left border, a "!" icon and the text "Спешно", so colour is not the only signal.
    - On a phone the table sits in a scrollable `role="region"` with `tabIndex=0` and a label.
  - Dates use one shared formatter: `Intl.DateTimeFormat('bg-BG', {timeZone:'Europe/Sofia', dateStyle:'short', timeStyle:'short'})`.
  - `src/lib/shared/ticket-labels.ts` holds the Bulgarian labels, the open-status set and the sort comparator. They are pure functions and unit-testable.

## 7. Ticket detail (`/bg/staff/tickets/[number]`)
- **Server**: `requireUser()` and `getStaff()`. Non-staff see "Нямате достъп". The number is validated against `^SD-\d{6,}$` and fetched with `.eq('ticket_number', n).maybeSingle()`. If missing, `notFound()`.
- **Client `TicketDetail`**: subscribes to `postgres_changes` filtered by `ticket_number=eq.<n>`, so the triage result appears live.
- **Sections**
  - Customer and order: name, email, order number, created and updated times, language and UI locale.
  - The customer message, as plain text in `whitespace-pre-wrap`. React escapes it; there is no `dangerouslySetInnerHTML`.
  - AI triage: summary, sentiment with strength and confidence (0-1 shown as %), department, urgency.
  - Policy decision: `policy_rule`, `status_reason`, refund requested and amount, defect reported, answer found in handbook.
  - Replies: the AI draft and the final reply, both plain text.
  - `handled_by`.
  - Image (S2-1): a plain link when `image_url` is `http(s)`, with `target="_blank"` and `rel="noopener noreferrer"`. Empty shows "Няма". Any other scheme shows "Невалиден адрес". It is never rendered as `<img>`.
- **Status change**
  - A labelled select with all 7 statuses and a "Запази статуса" button.
  - The UI updates optimistically, calls `updateTicketStatus`, and rolls back on failure with a clear error in `aria-live`.
  - On success it shows "Статусът е променен на ...".
  - Realtime keeps other windows in sync.

## 8. Docs and rules
- **CLAUDE.md**:
  - staff rules (Bulgarian only, `requireUser` in every staff page and action, only the publishable key in the browser)
  - the definition of "open"
  - the auth pattern
  - test accounts must never appear in the repo
- **README**:
  - a "Staff dashboard" section: how staff accounts are created (dashboard clicks, Auto Confirm, then a `support_staff` row via SQL; no credentials)
  - "RLS explained": what anon, non-staff authenticated and staff can do, plus the column grant and how Realtime applies RLS
- **`.env.example`**: no change.

## 9. Then: Playwright + axe and Spec 1 polish
This runs only after the Done-when checks pass, and I ask first if it is past 14:00.
- `@playwright/test` and `@axe-core/playwright`, with Chromium only.
- Pages: `/bg`, `/en`, the form error state, the form success state (with `page.route` mocking `/api/tickets`), `/bg/staff/login`, and the dashboard rendered with a mocked session if that is feasible within 10 minutes. Otherwise the dashboard gets a manual checklist.
- Target: 0 violations. Fix whatever axe finds.

## Verification (Done when)
1. `npm run build`, `npm run lint`, `npx tsc --noEmit` and `npm run check:dashes` all pass.
2. After the route-group move (S2-2), with the local mock, before any staff code:
   - `/bg`, `/en`, `/bg/ai-transparency`, `/bg/privacy`, `/bg/accessibility` return 200 with the header and footer.
   - `/bg/nope` returns the 404 page.
   - The form submit reaches the success card.
   - The console has no CSP errors (production build).
3. Locally (`npm run dev` with `.env.local`):
   - Signed out, `/bg/staff` redirects to login.
   - A wrong password shows the generic message.
   - The owner signs in as agent in the browser pane (I never type passwords) and sees the list and stats.
4. Realtime: I insert a `[TEST]` ticket (status New) via MCP `execute_sql`. It appears without a reload, the stats update and the polite announcement fires. Then I update it by SQL and the row changes live.
5. Status change in the UI works, and a second tab shows it live. A forced failure (not staff) rolls back.
6. As no-access (the owner signs in), the page shows "Нямате достъп". An in-page check calls `GET /rest/v1/tickets?select=id` with that session's token and reports only the row count, never the token. Expected: 0.
7. SQL check: `has_column_privilege('authenticated', 'public.tickets', 'message', 'UPDATE') = false`.
8. Production (after the PR merge on the owner's go):
   - The same checks run.
   - There are no CSP errors in the console and the Realtime WebSocket to `wss://asqapieguklbprkbnqtr.supabase.co` connects.
   - `curl -I /bg/staff/login` shows noindex and no-store.
9. `get_advisors` (security) shows no ERROR. After the owner's OK, the `[TEST]` tickets are deleted.
10. 13:30 checkpoint (S2-3): if the production checks in item 8 have not passed by 13:30, stop and report what is left.
