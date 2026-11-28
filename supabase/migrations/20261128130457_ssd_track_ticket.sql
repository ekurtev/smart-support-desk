-- Public "track a ticket" lookup. Called only by the Next.js API route /api/track
-- with the server-only secret key (service_role). Returns the ticket only when both
-- the number and the email match, so a customer can never see another ticket.
create or replace function public.track_ticket(p_number text, p_email text)
returns table (
  ticket_number text,
  status        text,
  created_at    timestamptz,
  updated_at    timestamptz,
  final_reply   text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.ticket_number,
    t.status,
    t.created_at,
    t.updated_at,
    case when t.status in ('Auto-answered', 'Approved & sent', 'Rejected') then t.final_reply end
  from public.tickets t
  where t.ticket_number = upper(btrim(p_number))
    and lower(t.customer_email) = lower(btrim(p_email))
  limit 1;
$$;

comment on function public.track_ticket(text, text) is
  'Track a ticket by number + email. Only ticket_number, status, timestamps and the sent reply. EXECUTE for service_role only.';

revoke all on function public.track_ticket(text, text) from public, anon, authenticated;
grant execute on function public.track_ticket(text, text) to service_role;
