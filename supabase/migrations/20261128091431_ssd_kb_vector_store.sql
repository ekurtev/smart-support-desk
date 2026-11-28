-- Knowledge base chunks for the n8n Supabase Vector Store node (OpenAI text-embedding-3-small, 1536 dims)

create table public.kb_documents (
  id         bigint generated always as identity primary key,
  content    text not null,
  metadata   jsonb not null default '{}'::jsonb,
  embedding  extensions.vector(1536),
  source     text generated always as (metadata ->> 'source') stored,
  section    text generated always as (metadata ->> 'section') stored
);
comment on table public.kb_documents is 'HomeTech support handbook chunks with embeddings. Written and read by n8n (service role) only. WF-1 deletes by source before reloading to avoid duplicates.';

create index kb_documents_embedding_hnsw_idx on public.kb_documents
  using hnsw (embedding extensions.vector_cosine_ops);
create index kb_documents_source_idx on public.kb_documents (source);

-- Signature and result shape expected by the n8n Supabase Vector Store node (Query Name: match_kb_documents)
create or replace function public.match_kb_documents(
  query_embedding extensions.vector(1536),
  match_count int default null,
  filter jsonb default '{}'::jsonb
)
returns table (id bigint, content text, metadata jsonb, similarity float)
language plpgsql
stable
set search_path = public, extensions
as $$
#variable_conflict use_column
begin
  return query
  select
    d.id,
    d.content,
    d.metadata,
    1 - (d.embedding <=> query_embedding) as similarity
  from public.kb_documents d
  where d.metadata @> filter
  order by d.embedding <=> query_embedding
  limit match_count;
end;
$$;

revoke execute on function public.match_kb_documents(extensions.vector, int, jsonb) from public, anon, authenticated;
grant execute on function public.match_kb_documents(extensions.vector, int, jsonb) to service_role;
