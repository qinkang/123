-- Supabase 架构：多租户游泳学校 WhatsApp 自动化
-- 运行命令：psql "$SUPABASE_DB_URL" -f supabase/schema.sql

create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;
create extension if not exists vector; -- pgvector

-- 租户与成员
create table if not exists public.tenants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  wati_api_key text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_users (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','agent')),
  created_at timestamptz not null default now()
);

-- 联系人与会话
create table if not exists public.contacts (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  phone text not null,
  name text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(tenant_id, phone)
);

create table if not exists public.conversations (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete cascade,
  status text default 'open',
  last_message_at timestamptz,
  session_tag text, -- 用于转化归因
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  sender text not null,
  body text not null,
  ai_confidence numeric,
  ai_version text,
  tags text[] default '{}',
  wati_message_id text,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

-- 报名 / 转化
create table if not exists public.conversions (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete cascade,
  type text not null check (type in ('trial','booking','payment')),
  amount numeric,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- RAG 文档与向量
create table if not exists public.documents (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  title text not null,
  content text not null,
  category text,
  created_at timestamptz default now()
);

create table if not exists public.document_chunks (
  id uuid primary key default uuid_generate_v4(),
  document_id uuid references public.documents(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- 用于看板的每日汇总
create table if not exists public.analytics_daily (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  day date not null,
  messages_in int default 0,
  messages_out int default 0,
  ai_replies int default 0,
  conversions int default 0,
  ai_success_rate numeric,
  created_at timestamptz default now(),
  unique(tenant_id, day)
);

-- 元数据辅助函数
create or replace function public.current_tenant_id() returns uuid as $$
  select nullif(current_setting('request.jwt.claim.tenant_id', true), '')::uuid;
$$ language sql stable;

create or replace function public.current_role_name() returns text as $$
  select nullif(current_setting('request.jwt.claim.role', true), '');
$$ language sql stable;

-- pgvector 相似度查询封装
create or replace function public.match_document_chunks(
  tenant_id uuid,
  embedding vector,
  match_count int default 5,
  filter jsonb default '{}'::jsonb
) returns table(id uuid, document_id uuid, content text, similarity float) language plpgsql as $$
begin
  return query
  select c.id, c.document_id, c.content, 1 - (c.embedding <=> embedding) as similarity
  from public.document_chunks c
  where c.tenant_id = tenant_id
    and (filter = '{}'::jsonb or c.metadata @> filter)
  order by c.embedding <=> embedding
  limit match_count;
end;
$$;

-- 防重复的 WATI 投递索引
create unique index if not exists messages_wati_uidx on public.messages (wati_message_id) where wati_message_id is not null;
