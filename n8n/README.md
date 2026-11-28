# n8n workflow exports

JSON exports of all n8n workflows (exported 2026-11-28). Import them in n8n via **Workflows > Import from File**, then connect the credentials.

| File | Trigger | Purpose |
|---|---|---|
| [EXAM - WF1 - Knowledge Base Load.json](EXAM%20-%20WF1%20-%20Knowledge%20Base%20Load.json) | Manual Trigger | Loads the support handbook (10 sections, verbatim from the assignment) into `kb_documents` with OpenAI embeddings; deletes the old chunks of the same source first, so it is safe to re-run |
| [EXAM - WF2 - Ticket Intake & Triage.json](EXAM%20-%20WF2%20-%20Ticket%20Intake%20%26%20Triage.json) | Webhook POST `/webhook/support-ticket` (Header Auth) | R1 order check, ticket number back to the API, prompt-injection check, AI triage, handbook RAG (vector top 8 -> Cohere rerank -> best 4), draft reply, rules R2-R8, ticket update, starts WF3 |
| [EXAM - WF3 - Reply & Human Approval.json](EXAM%20-%20WF3%20-%20Reply%20%26%20Human%20Approval.json) | Execute Workflow Trigger (`ticket_id`), started by WF2 | Automatic reply by email (Resend) or Telegram approval (Approve / edit / Reject); updates the ticket after a successful send |
| [EXAM - WF4 - Daily Manager Report.json](EXAM%20-%20WF4%20-%20Daily%20Manager%20Report.json) | Schedule Trigger, daily 08:00 Europe/Sofia | Extra feature: report for the previous day - deterministic counts by status, department, urgency, open tickets and refunds, plus 4-6 AI summary bullets (Summarization Chain), emailed to the manager via Resend |
| [EXAM - WF9 - Error Handler.json](EXAM%20-%20WF9%20-%20Error%20Handler.json) | Error Trigger | Error workflow of WF1-WF4: writes `error_log` and sends a Telegram notice |

Checked before committing:
- **No secrets:** credentials appear only as id + name (they live in n8n Credentials); no API keys, tokens, passwords, webhook secret values or Authorization header values.
- **Not secret but visible:** the owner's Telegram chat id (Config nodes of WF3 and WF9), the owner's email and support sender address (WF3, WF4) and the n8n host URL (Config nodes and sticky notes).
- Every node, including sub-nodes, has a note shown in the flow; title and section sticky notes in every workflow.
- No pinned data, no disabled nodes, no test conditions; WF4 `report_day_offset` = 1.
- Settings: timezone Europe/Sofia in all five; `errorWorkflow` = WF9 in WF1-WF4.
- The WF1 export is excluded from `npm run check:dashes` because the handbook text is verbatim from the assignment.
