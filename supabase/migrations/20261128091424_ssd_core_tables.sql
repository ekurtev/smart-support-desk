-- Smart Support Desk: core tables (orders, tickets, security_log, error_log, support_staff)

create table public.orders (
  order_number    text primary key check (order_number ~ '^HT-[0-9]{5}$'),
  customer_name   text not null check (char_length(customer_name) between 1 and 200),
  customer_email  text not null check (customer_email = lower(customer_email) and position('@' in customer_email) > 1),
  product         text not null,
  purchase_date   date not null,
  amount_eur      numeric(10,2) not null check (amount_eur >= 0),
  delivery_status text not null,
  created_at      timestamptz not null default now()
);
comment on table public.orders is 'HomeTech orders (PoC seed data). n8n checks order number + email (R1) and reads dates/amounts for the refund and warranty rules. Staff can read; anon has no access.';

create sequence public.tickets_number_seq start with 100;

create table public.tickets (
  id                    uuid primary key default gen_random_uuid(),
  ticket_number         text not null unique default ('SD-' || lpad(nextval('public.tickets_number_seq')::text, 6, '0')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  order_number          text not null references public.orders (order_number) on update cascade on delete restrict,
  customer_name         text not null,
  customer_email        text not null,
  message               text not null check (char_length(message) between 1 and 2000),
  image_url             text,
  language              text,
  ui_locale             text check (ui_locale in ('bg', 'en')),
  department            text check (department in ('Technical support', 'Returns & refunds', 'Shipping & delivery', 'Billing & invoices', 'Other')),
  sentiment             text check (sentiment in ('Positive', 'Neutral', 'Negative')),
  sentiment_strength    numeric(4,3) check (sentiment_strength between 0 and 1),
  sentiment_confidence  numeric(4,3) check (sentiment_confidence between 0 and 1),
  urgency               text check (urgency in ('Low', 'Medium', 'High')),
  ai_summary            text,
  ai_draft_reply        text,
  final_reply           text,
  refund_requested      boolean,
  refund_amount_eur     numeric(10,2) check (refund_amount_eur >= 0),
  defect_reported       boolean,
  answer_found_in_kb    boolean,
  policy_rule           text,
  status                text not null default 'New' check (status in ('New', 'Auto-answered', 'Waiting for approval', 'Approved & sent', 'Rejected', 'Manual review', 'Closed')),
  status_reason         text,
  handled_by            text,
  ai_raw                jsonb
);
alter sequence public.tickets_number_seq owned by public.tickets.ticket_number;
comment on table public.tickets is 'Support tickets. Inserted by n8n WF-2 as New (AI fields null), updated after triage and approval. Staff read all and may update status only.';
comment on column public.tickets.ui_locale is 'Locale of the form the customer used (bg/en). The AI-detected message language is in language.';

create index tickets_order_number_idx on public.tickets (order_number);
create index tickets_status_idx on public.tickets (status);
create index tickets_created_at_idx on public.tickets (created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_set_updated_at
  before update on public.tickets
  for each row execute function public.set_updated_at();

create table public.security_log (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  source_field   text not null,
  original_text  text,
  reason         text,
  detector       text,
  score          numeric(5,4),
  order_number   text,
  ticket_id      uuid references public.tickets (id) on delete set null
);
comment on table public.security_log is 'Detected prompt-injection / jailbreak attempts, written by n8n. original_text holds the normalised message (see README > Security).';
create index security_log_ticket_id_idx on public.security_log (ticket_id);
create index security_log_created_at_idx on public.security_log (created_at desc);

create table public.error_log (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  workflow_name  text,
  node_name      text,
  error_code     text,
  error_message  text,
  execution_id   text,
  execution_url  text,
  payload        jsonb
);
comment on table public.error_log is 'Errors captured by the n8n Error Workflow.';
create index error_log_created_at_idx on public.error_log (created_at desc);

create table public.support_staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text not null unique check (email = lower(email) and position('@' in email) > 1),
  role        text not null default 'agent' check (role in ('agent', 'manager')),
  created_at  timestamptz not null default now()
);
comment on table public.support_staff is 'Allowlist of approved support staff. Managed by the owner via SQL only. Only listed users can read tickets/orders.';
