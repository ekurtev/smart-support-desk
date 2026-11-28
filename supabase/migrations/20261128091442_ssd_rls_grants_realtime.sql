-- RLS on every table; anon has no access; only staff in support_staff can read tickets/orders and update tickets.status.

alter table public.orders        enable row level security;
alter table public.tickets       enable row level security;
alter table public.kb_documents  enable row level security;
alter table public.security_log  enable row level security;
alter table public.error_log     enable row level security;
alter table public.support_staff enable row level security;

revoke all on table public.orders, public.tickets, public.kb_documents, public.security_log, public.error_log, public.support_staff
  from anon, authenticated;
revoke all on sequence public.tickets_number_seq from anon, authenticated;
revoke all on sequence public.kb_documents_id_seq, public.security_log_id_seq, public.error_log_id_seq from anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- support_staff: a signed-in user can see only their own allowlist row (used by the policies below and by the dashboard)
grant select on table public.support_staff to authenticated;
create policy support_staff_select_self on public.support_staff
  for select to authenticated
  using (user_id = (select auth.uid()));

-- orders: staff read
grant select on table public.orders to authenticated;
create policy orders_select_staff on public.orders
  for select to authenticated
  using (exists (select 1 from public.support_staff s where s.user_id = (select auth.uid())));

-- tickets: staff read, staff update of status only (column-level grant)
grant select on table public.tickets to authenticated;
grant update (status) on table public.tickets to authenticated;
create policy tickets_select_staff on public.tickets
  for select to authenticated
  using (exists (select 1 from public.support_staff s where s.user_id = (select auth.uid())));
create policy tickets_update_staff on public.tickets
  for update to authenticated
  using (exists (select 1 from public.support_staff s where s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.support_staff s where s.user_id = (select auth.uid())));

-- n8n-only tables: explicit deny for client roles (service_role bypasses RLS)
create policy kb_documents_deny_clients on public.kb_documents
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy security_log_deny_clients on public.security_log
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy error_log_deny_clients on public.error_log
  as restrictive for all to anon, authenticated using (false) with check (false);

-- Realtime for the staff dashboard (Realtime applies the SELECT policy, so only staff receive changes)
alter publication supabase_realtime add table public.tickets;
