# Specification 2 - staff dashboard (Supabase Auth, RLS, Realtime)

> Saved verbatim as given by the product owner. Corrections are in [../corrections.md](../corrections.md) and override this text where they differ.

Re-read docs/assignment/EAIA_Izpit_Smart_Support_Desk.docx, Stage 1 "Фронтенд - служебно табло" and Stage 4 security, before planning. Make a plan and ask me about anything unclear.

## Goal
HomeTech's four support agents see every ticket in a live dashboard, open a ticket to understand the AI triage and the policy decision, and change its status. Only approved staff see anything.

## Who uses it
Support agents and the support manager, on a laptop (must still work on a phone). Bulgarian UI only, plain "-" only (the public site stays bilingual).

## What it must do
1. Sign-in with Supabase Auth, email + password (the brief requires email sign-in; mentors need a simple test login).
   - Routes under /bg/staff (login at /bg/staff/login). Use @supabase/ssr with the publishable key; verify the user on the server (getClaims / getUser) in the proxy and again in every staff page and server action - never trust the client.
   - Sign-ups stay disabled in Supabase; staff accounts are created by me in the Supabase dashboard. Tell me the exact clicks. Never ask me for or print a password.
   - Approved staff = row in support_staff. A signed-in user who is not in support_staff sees "Нямате достъп" and zero data - guaranteed by RLS, not only by the UI. Sign-out button.
   - Generic login error ("Грешен имейл или парола") - never reveal whether an email exists. Show a friendly message if Supabase rate-limits sign-in.
2. Ticket list that updates live (Supabase Realtime postgres_changes on tickets) when n8n inserts or updates a ticket - no reload. Show a small "на живо" indicator and reconnect if the channel drops.
   - Columns: ticket number, created at (Europe/Sofia), customer, order number, department, urgency, sentiment, status, policy rule.
   - Filters: status, department, urgency (multi-select or simple selects), plus a text search on ticket number / customer / order number. Filters survive a refresh (URL query params).
   - Default sort: High urgency first, then newest. High urgency rows are visually highlighted (colour + icon + text "Спешно", not colour only).
3. Statistics at the top: open tickets by department and by urgency. "Open" = every status except Closed, Approved & sent and Rejected (put this definition in CLAUDE.md). Updates live with the list.
4. Ticket detail (side panel or /bg/staff/tickets/[number]): customer message (rendered as plain text, never HTML), AI summary, sentiment with strength and confidence, department, urgency, language, the policy decision (policy_rule + status_reason), refund requested / amount, defect reported, answer found in handbook, the AI draft reply and the final reply, handled by, created / updated times.
   - The staff member can change the status (all 7 statuses, e.g. Close a ticket). The update goes through RLS (only the status column is granted). Optimistic UI with rollback and a clear error if the update fails.
5. Test staff for the mentors: one agent account (role agent) to put in the submission email, plus one signed-in non-staff test account to prove RLS. Seed support_staff through MCP once I tell you the user ids (or look them up by email via MCP).

## Security and quality
- No secret or service-role key in the browser; the dashboard uses only the publishable key + the user's session; all access is enforced by RLS.
- CSP: keep the nonce CSP; connect-src already allows the Supabase https and wss origins - verify Realtime works in production with no CSP errors.
- Staff pages: noindex, Cache-Control no-store, not linked from the public site.
- WCAG 2.2 AA: table with proper headers, filters with labels, live updates announced politely (aria-live) without stealing focus, keyboard-only use, focus visible, 44x44 targets.
- Plain "-" everywhere (npm run check:dashes before every commit).

## Done when
Build, lint, typecheck, check:dashes pass. On production: the agent account signs in and sees the tickets and the stats; a ticket inserted by SQL through MCP (status New) appears without reload; changing the status works and is visible in a second browser window; the non-staff account sees nothing (UI and a direct REST call with its token return 0 rows); signed-out users are redirected to the login. PR on GitHub, merged after my go.

## Documentation
English docs/specs/spec-2.md, plan versions in docs/plans/, corrections in docs/corrections.md, README updated (staff login section, RLS explanation). Mentor test login goes into the submission email, not into the repo.
