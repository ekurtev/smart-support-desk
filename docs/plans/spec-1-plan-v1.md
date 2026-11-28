# Specification 1 - plan v1 (as first presented, superseded by v2)

> Plan v1 was presented in Claude Code plan mode and rejected with corrections 1-7 (see [../corrections.md](../corrections.md)). Plan v2 ([spec-1-plan-v2.md](spec-1-plan-v2.md)) is the approved version.

## Context
EAIA final exam, 2026-11-28. Spec 1: Supabase schema + seed, Bulgarian public support form, server-side `/api/tickets` proxy to n8n, security baseline, docs, private GitHub repo with a PR, first Vercel (fra1) deploy.

## Decisions taken with the user before v1
- Extra seed orders with the owner's email: HT-10429 (HT Plug Mini, today-4 days, EUR 24.90, R2 path) and HT-10430 (HT Cam Outdoor, today-10 days, EUR 149.00, R3 path).
- Deploy through the Vercel Git integration; merge to main on the owner's go so production opens on the phone.
- Correction 0: `ticket.expectedResponse` is fixed text from the n8n Config node, because WF-2 responds before AI triage. The route falls back to "до 1 работен ден". All AI columns nullable, tickets inserted as `New`.

## 1. Docs and security baseline (first commit on main)
spec, plan, corrections in docs/; `.gitignore` with `.env*` except `.env.example`; `.claude/settings.json` denying Read of `.env*` and `.vercel/**`; `.env.example` names only; CLAUDE.md (stack, hard rules, API contract); README skeleton with the 9 sections; `gh repo create ekurtev/smart-support-desk --private`.

## 2. Database via Supabase MCP `apply_migration`, mirrored in `supabase/migrations/`
1. `ssd_core_tables`: orders (order_number pk `^HT-\d{5}$`), tickets (uuid id, `ticket_number` default `'SD-' || lpad(nextval(seq),6,'0')`, updated_at trigger, checks on department/sentiment/urgency/status, nullable AI fields), security_log, error_log, support_staff (user_id -> auth.users, email, role agent|manager).
2. `ssd_kb_vector_store`: kb_documents (bigint identity, content, metadata, `extensions.vector(1536)`, generated source/section, HNSW cosine, btree on source) and `match_kb_documents(query_embedding, match_count, filter)` returning (id, content, metadata, similarity), execute only for service_role.
3. `ssd_rls_grants_realtime`: RLS on all; revoke from anon/authenticated; staff-only SELECT on tickets/orders via `exists (select 1 from support_staff where user_id = (select auth.uid()))`; `grant update (status)` on tickets; restrictive deny policies on kb_documents/security_log/error_log; tickets added to `supabase_realtime`.
4. `ssd_seed_orders`: 8 xlsx orders with dates relative to `current_date` (HT-10424 = 30 months ago) + 2 extra orders.
5. Verify with list_tables, SQL checks and get_advisors (security + performance).

## 3. Next.js app (branch `spec-1-foundation`)
create-next-app (TS, App Router, Tailwind v4, ESLint, src/); security headers from techcorp next.config; `vercel.json` region fra1; shared zod schema; `src/lib/server/n8n.ts` adapted from techcorp (server-only, X-Webhook-Secret, 55 s timeout, fixed Bulgarian messages, codes VALIDATION/ORDER_NOT_FOUND/INTERNAL); `src/app/api/tickets/route.ts` (maxDuration 60, 415/413 checks, no-store); mobile-first `SupportForm` with inline errors, counter, loading state and success card; `scripts/mock-n8n.mjs` for local verification; `.env.local` written with a generated secret.

## 4. Git, PR, deploy
Staged commits on `spec-1-foundation`, PR to main, Vercel Git integration, merge on the owner's go.

## Verification
build, lint, typecheck; curl matrix against the mock; browser pane in mobile preset; RLS checks with SQL role switching; get_advisors shown to the owner.
