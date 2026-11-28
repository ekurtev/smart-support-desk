# Testing evidence

No credentials, tokens or passwords are recorded here. Test tickets are marked `[TEST]` in the message.

## Specification 2 - RLS evidence (2026-11-28, local production build against the live Supabase project)

### No-access account: direct REST calls with its own token
Account `no-access@hometech.example` exists in Supabase Auth (Auto Confirm) but has **no** `support_staff` row. The calls were made from the signed-in browser session with the publishable key plus that user's access token, at the moment when the agent account could see 1 ticket (`SD-000100`), so 0 rows below is RLS at work and not an empty table. The UI showed "Нямате достъп".

| REST call (publishable key + no-access token) | Result |
|---|---|
| `GET tickets` | 200, **0 rows** (agent sees 1 at the same time) |
| `GET orders` | 200, **0 rows** |
| `GET support_staff` | 200, **0 rows** |
| `GET security_log` | 403, permission denied (no grant) |
| `PATCH tickets` set `status` = Closed on SD-000100 | 200, **0 rows changed** (RLS policy) |
| `PATCH tickets` set `message` | 403, permission denied (no column grant) |

Afterwards `SD-000100` was still `New` with its original message (checked via MCP `execute_sql`).

### Database-level check (MCP `execute_sql`, `set local role authenticated` + the real user's JWT claims, rolled back)
| Check | no-access | agent |
|---|---|---|
| visible tickets | 0 | 1 |
| visible orders | 0 | - |
| visible support_staff rows | 0 | - |
| `has_column_privilege('authenticated','public.tickets','message','UPDATE')` | false | false |
| `has_column_privilege('authenticated','public.tickets','status','UPDATE')` | true (but RLS blocks rows) | true |

### Realtime and status change (agent account, local production build)
| Step | Result |
|---|---|
| Dashboard open, indicator | "На живо" |
| MCP `insert` of `[TEST]` ticket SD-000101 (High, Technical support, Negative, New) | appeared without reload at the top, highlighted (red row, "!", "Спешно"); stats: open 2, Техническа поддръжка 1, Висока 1; polite announcement "Ново запитване SD-000101 - Спешно" |
| MCP `update` SD-000101 to Waiting for approval / R6 | row updated live; announcement "SD-000101: статус Чака одобрение" |
| Detail page SD-000101: status changed to Closed in the UI | "Статусът е променен на Затворено."; DB status `Closed` |
| Second tab with `?urgency=High` | row changed to "Затворено" live, open total 2 -> 1, filter kept from the URL |

### Status rollback (optimistic UI)
Not reachable by design. The status control is rendered only for approved staff, and for staff the update succeeds (RLS + `GRANT UPDATE (status)`). A signed-in non-staff user never gets the control because the page shows "Нямате достъп" first, so there is no real path to a failed save from the UI. The rollback branch in `TicketDetailView.tsx` stays as a safety net for DB or network errors.

### Auth flow
| Check | Result |
|---|---|
| Signed out `/bg/staff`, `/bg/staff/tickets/SD-000100` | 307 to `/bg/staff/login` |
| `/en/staff` | 307 to `/bg/staff` |
| Wrong email / password | "Грешен имейл или парола." (no hint whether the email exists) |
| Staff pages headers | `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, `<meta name="robots" content="noindex, nofollow, nocache">` |

## End-to-end run on production (2026-11-28, n8n live)
Real ticket submitted through the public form at https://smart-support-desk-nu.vercel.app/bg (order `HT-10429`, a return request for HT Plug Mini).

| Step | Result |
|---|---|
| Form -> `POST /api/tickets` -> n8n WF-2 | ticket `SD-000105` created, success card shown |
| WF-2 triage | Returns & refunds, Medium, Neutral (strength 50%, confidence 90%), language bg, answer found in the handbook |
| WF-2 policy | R2 "връщане до 30 дни (ден 4) и сума 24.90 EUR <= 100.00 EUR - одобрено автоматично", refund requested, EUR 24.90, no defect, status `Auto-answered` |
| WF-3 reply | AI draft and final reply stored, `handled_by` = "AI (automatic, rule R2)"; email delivered via Resend from support@eliankurtev.com (confirmed by the owner in the inbox) |
| Dashboard | `SD-000105` visible with all AI fields in the list and the detail page |

Earlier real runs from the same order during the WF-2 import:
| Ticket | Status | Department / urgency / sentiment | Rule | Note |
|---|---|---|---|---|
| SD-000102 | New | - / - / - | - | stored before triage was wired; shown as "Без отдел" / "Неопределена" |
| SD-000103 | Waiting for approval | Returns & refunds / High / Negative | R6 | highlighted "Спешно", AI draft present, waits for a human |
| SD-000104 | Auto-answered | Returns & refunds / Medium / Neutral | R2 | AI draft present, no final reply (before WF-3 was connected) |
| SD-000105 | Auto-answered | Returns & refunds / Medium / Neutral | R2 | full run including the email |

Finding: the AI reply of SD-000105 contains an en dash (U+2013) in "5-7 работни дни", which breaks the plain-hyphen rule in the customer email. Fix in n8n (prompt rule plus a replace step before storing and sending).

## Specification 2 - production checks (2026-11-28, after the PR #2 merge)
| Check | Result |
|---|---|
| Signed out `/bg/staff`, `/bg/staff/tickets/SD-000100` | 307 to `/bg/staff/login`; `/en/staff` 307 to `/bg/staff` |
| Headers on `/bg/staff/login` | `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`, `X-Robots-Tag: noindex, nofollow`, robots meta noindex; CSP `connect-src` allows `https://` and `wss://asqapieguklbprkbnqtr.supabase.co` |
| Public site | `/bg`, `/en`, `/bg/privacy` 200, `/bg/nope` 404, no link to `/staff` |
| Agent signed in | list shows all tickets incl. real SD-000102..105; open total 5 (by department: Връщане и възстановяване 3, Без отдел 2; by urgency: Висока 1, Средна 2, Неопределена 2); indicator "На живо"; console without errors |
| MCP `insert` of `[TEST]` SD-000108 (High) | appeared live at the top, highlighted, announced "Ново запитване SD-000108 - Спешно", open total 5 -> 6 (proves the Realtime WebSocket under the production CSP) |
| MCP `update` SD-000108 to Manual review / R8 | row updated live, announced |
| Second tab: detail SD-000108, status set to Closed in the UI | "Статусът е променен на Затворено."; list tab updated live, open total 6 -> 5; DB status `Closed` |
| `get_advisors` security | no ERROR; WARN leaked password protection off (needs the Pro plan, see README "Limitations"); INFO only on other courses' `lc4_`/`lc5_` tables |

### No-access account on production
Signed in as `no-access@hometech.example` (no `support_staff` row). The UI shows "Нямате достъп" and no table. REST calls from that browser session with the publishable key plus the user's own access token, while 4 real tickets (SD-000102..105) exist:

| REST call (publishable key + no-access token) | Result |
|---|---|
| `GET tickets` | 200, **0 rows** (4 exist) |
| `GET orders` | 200, **0 rows** |
| `GET support_staff` | 200, **0 rows** |
| `GET security_log`, `error_log`, `kb_documents` | 403, permission denied (no grant) |
| `PATCH tickets` set `status` = Closed on SD-000105 | 200, **0 rows changed** (RLS policy) |
| `PATCH tickets` set `message` on SD-000105 | 403, permission denied (no column grant) |

Afterwards SD-000105 was still `Auto-answered` with its original message and `updated_at` (checked via MCP `execute_sql`).

SD-000106 and SD-000107 do not exist: two test inserts were rejected by the department check constraint, and Postgres sequences do not roll back, so the numbers were skipped.

### Cleanup
The `[TEST]` tickets SD-000100, SD-000101 and SD-000108 were deleted by the owner in the Supabase SQL editor after the checks. Only the real tickets SD-000102..105 remain (verified with a read-only query).
