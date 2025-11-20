-- 多租户隔离的 RLS 策略
-- 运行顺序：在 schema.sql 之后执行 psql "$SUPABASE_DB_URL" -f supabase/policies.sql

alter table public.tenants enable row level security;
alter table public.tenant_users enable row level security;
alter table public.contacts enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversions enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.analytics_daily enable row level security;

-- 期望 JWT 中包含：tenant_id (uuid), role (text)

create policy "tenant scoped read" on public.tenants
  for select using (id = public.current_tenant_id());

create policy "tenant users manage" on public.tenant_users
  using (tenant_id = public.current_tenant_id());

create policy "contacts tenant" on public.contacts
  using (tenant_id = public.current_tenant_id());

create policy "conversations tenant" on public.conversations
  using (tenant_id = public.current_tenant_id());

create policy "messages tenant" on public.messages
  using (tenant_id = public.current_tenant_id());

create policy "conversions tenant" on public.conversions
  using (tenant_id = public.current_tenant_id());

create policy "documents tenant" on public.documents
  using (tenant_id = public.current_tenant_id());

create policy "document chunks tenant" on public.document_chunks
  using (tenant_id = public.current_tenant_id());

create policy "analytics tenant" on public.analytics_daily
  using (tenant_id = public.current_tenant_id());

-- 允许 service role 拥有更高权限
revoke all on schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select, insert, update on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
