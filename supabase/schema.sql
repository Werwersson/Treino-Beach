-- Schema do banco de dados para o Diário de Treino (Supabase / PostgreSQL)
-- Execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.workouts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  tpl text not null check (char_length(tpl) <= 20),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

-- Índice para acelerar buscas incrementais de sincronização por usuário
create index if not exists workouts_user_updated_idx
  on public.workouts (user_id, updated_at);

-- Função e trigger para atualizar updated_at automaticamente a cada update
create or replace function public.set_workouts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_workouts_updated_at on public.workouts;

create trigger trg_workouts_updated_at
  before update on public.workouts
  for each row
  execute function public.set_workouts_updated_at();

-- Segurança em nível de linha (RLS)
alter table public.workouts enable row level security;

-- Garante que o papel anon não tenha acesso algum à tabela
revoke all on public.workouts from anon, public;
grant select, insert, update, delete on public.workouts to authenticated;

-- Políticas separadas por operação, apenas para usuários autenticados (próprio user_id)
drop policy if exists "workouts_select_own" on public.workouts;
create policy "workouts_select_own"
  on public.workouts
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "workouts_insert_own" on public.workouts;
create policy "workouts_insert_own"
  on public.workouts
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "workouts_update_own" on public.workouts;
create policy "workouts_update_own"
  on public.workouts
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "workouts_delete_own" on public.workouts;
create policy "workouts_delete_own"
  on public.workouts
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Opcional: habilita Realtime na tabela workouts para sincronização instantânea entre aparelhos
do $$
begin
  alter publication supabase_realtime add table public.workouts;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
