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

### Auth flow
| Check | Result |
|---|---|
| Signed out `/bg/staff`, `/bg/staff/tickets/SD-000100` | 307 to `/bg/staff/login` |
| `/en/staff` | 307 to `/bg/staff` |
| Wrong email / password | "Грешен имейл или парола." (no hint whether the email exists) |
| Staff pages headers | `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, `<meta name="robots" content="noindex, nofollow, nocache">` |
