# Specification 1 - database, public support form, API route, first deploy

> Saved verbatim as given by the product owner. Later corrections are in [../corrections.md](../corrections.md) and override this text where they differ.

## Goal
HomeTech (online smart-home shop) needs a PoC Smart Support Desk: a customer submits a support request, n8n triages it with AI and stores a ticket; staff see tickets in a live dashboard (Specification 2, next).

## Who uses it
Customers in Bulgaria and the EU, mostly on a phone. UI text in Bulgarian, plain hyphen "-" only.

## What it must do
1. Database in the existing Supabase project (ref asqapieguklbprkbnqtr) ONLY through the Supabase MCP (apply_migration), mirrored in supabase/migrations/. Use the project-scoped "supabase" MCP server from .mcp.json; if it is not available, use the claude.ai Supabase connector but only on project asqapieguklbprkbnqtr. Do not touch existing lc4_/lc5_/lc6_ objects.
   - orders: order_number (unique), customer_name, customer_email, product, purchase_date (date), amount_eur, delivery_status.
   - tickets: ticket_number (generated, human readable, e.g. SD-000123), created_at, updated_at, order_number (fk), customer_name, customer_email, message, image_url null, language, department (Technical support | Returns & refunds | Shipping & delivery | Billing & invoices | Other), sentiment, sentiment_strength, sentiment_confidence, urgency (Low | Medium | High), ai_summary, ai_draft_reply, final_reply, refund_requested boolean, refund_amount_eur, defect_reported boolean, answer_found_in_kb boolean, policy_rule, status (New | Auto-answered | Waiting for approval | Approved & sent | Rejected | Manual review | Closed), status_reason, handled_by, ai_raw jsonb.
   - kb_documents for the n8n Supabase Vector Store node: id bigint, content text, metadata jsonb, embedding vector(1536) (OpenAI text-embedding-3-small), generated columns source and section from metadata, HNSW cosine index, and function match_kb_documents(query_embedding vector(1536), match_count int, filter jsonb) in the format that node expects.
   - security_log: created_at, source_field, original_text, reason, detector, score, order_number, ticket_id null.
   - error_log: created_at, workflow_name, node_name, error_code, error_message, execution_id, execution_url, payload jsonb.
   - support_staff: allowlist of approved staff (auth user id, email, role agent | manager).
   - RLS ON for every table. anon: no access at all (the public form never touches Supabase - n8n writes with the service role). authenticated AND in support_staff: SELECT on tickets and orders, UPDATE of tickets.status only (column-level grant). Any other signed-in user sees nothing. Add tickets to the Realtime publication. Run get_advisors (security) at the end and show me the result.
   - Seed orders from the xlsx sheet "orders" with dates relative to today (current_date - N days; HT-10424 = 30 months ago). Keep the 8 orders unchanged and add 2 extra orders with my own email (ask me for it) so I receive the reply emails.
2. Public page "/": mobile-first support form (name, email, order number, message up to 2000 chars), clear inline validation errors, loading state. After success: ticket number and expected response time. Customers can only submit; they can never read tickets.
3. POST /api/tickets (server-side route handler): zod validation, then POST {N8N_BASE_URL}/webhook/support-ticket with header X-Webhook-Secret = N8N_WEBHOOK_SECRET, timeout 55 s, maxDuration 60. The browser never calls n8n or sees its URL. Map upstream errors to {ok:false, code, message} with fixed Bulgarian messages; never forward raw upstream errors.
   Contract - request: {name, email, orderNumber, message}
   200 {ok:true, ticket:{number, expectedResponse}}
   4xx/5xx {ok:false, code: VALIDATION | ORDER_NOT_FOUND | INTERNAL, message}
   ORDER_NOT_FOUND covers both an unknown order number and an email that does not match - same message.
4. Security baseline: .gitignore with .env* (except .env.example) before the first commit; .claude/settings.json denying Read of .env files and .vercel/**; .env.example with names only (N8N_BASE_URL, N8N_WEBHOOK_SECRET, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY); security headers; never NEXT_PUBLIC_ for secrets.
5. CLAUDE.md with the stack, hard rules and the API contract. README skeleton with sections: What it does, Architecture, n8n workflows, Variables and credentials, Run locally, Deploy, What we changed in the plan and why, Limitations and next steps, Code review and security review.

## Technologies
Next.js (App Router, TypeScript, Tailwind) on Vercel, region fra1; Supabase; n8n on a separate host. A direction, not a recipe.
Reference patterns you may read: ~/Projects/LC6 - HW1 - Lead Desk (my earlier project: Supabase Auth, RLS allowlist, Realtime) and ~/Downloads/Encorp AI - n8n - 2026/8. Google Console & Secrets/Exam Workshop/techcorp-expense-analyzer-main (lib/server/n8n.ts proxy pattern).

## Done when
Build, lint and typecheck pass; migrations applied and mirrored; advisors clean for the new objects; private GitHub repo ekurtev/smart-support-desk with a PR; I can open the form on my phone.

## Documentation
Everything for submission (docs, README, commits, PRs) in English; only UI text in Bulgarian. Save this specification, each plan version and my corrections in docs/.
