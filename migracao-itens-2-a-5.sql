-- SARI 2 PRO — migração dos itens 4 e 5 (rodar no SQL Editor do Supabase,
-- projeto sari-2-pro). Pode rodar mais de uma vez sem quebrar.
-- Não contém senhas nem chaves.

-- 1) Pedidos de desbloqueio (item 5)
create table if not exists public.pedidos_desbloqueio (
  id uuid primary key default gen_random_uuid(),
  matricula text not null,
  nome text,
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);

alter table public.pedidos_desbloqueio enable row level security;

-- Função auxiliar: quem está logado é admin?
create or replace function public.sou_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Aluno cria o próprio pedido
drop policy if exists "pedidos_insert_proprio" on public.pedidos_desbloqueio;
create policy "pedidos_insert_proprio"
  on public.pedidos_desbloqueio for insert
  to authenticated
  with check (
    matricula = (select matricula from public.perfis where id = auth.uid())
  );

-- Aluno vê os próprios pedidos; admin vê todos
drop policy if exists "pedidos_select" on public.pedidos_desbloqueio;
create policy "pedidos_select"
  on public.pedidos_desbloqueio for select
  to authenticated
  using (
    public.sou_admin()
    or matricula = (select matricula from public.perfis where id = auth.uid())
  );

-- Só admin resolve (aprovar/recusar)
drop policy if exists "pedidos_update_admin" on public.pedidos_desbloqueio;
create policy "pedidos_update_admin"
  on public.pedidos_desbloqueio for update
  to authenticated
  using (public.sou_admin())
  with check (public.sou_admin());

-- 2) Garantir que o admin enxerga o que o painel precisa (item 5)
--    (se essas políticas já existirem com outro nome, estas são redundantes e seguras)
drop policy if exists "sari_admin_select_restricoes" on public.restricoes;
create policy "sari_admin_select_restricoes"
  on public.restricoes for select
  to authenticated
  using (public.sou_admin());

drop policy if exists "sari_admin_select_faltas" on public.faltas;
create policy "sari_admin_select_faltas"
  on public.faltas for select
  to authenticated
  using (public.sou_admin());

drop policy if exists "sari_admin_update_faltas" on public.faltas;
create policy "sari_admin_update_faltas"
  on public.faltas for update
  to authenticated
  using (public.sou_admin())
  with check (public.sou_admin());

drop policy if exists "sari_admin_insert_faltas" on public.faltas;
create policy "sari_admin_insert_faltas"
  on public.faltas for insert
  to authenticated
  with check (public.sou_admin());

drop policy if exists "sari_admin_select_agendamentos" on public.agendamentos;
create policy "sari_admin_select_agendamentos"
  on public.agendamentos for select
  to authenticated
  using (public.sou_admin());

drop policy if exists "sari_admin_update_agendamentos" on public.agendamentos;
create policy "sari_admin_update_agendamentos"
  on public.agendamentos for update
  to authenticated
  using (public.sou_admin())
  with check (public.sou_admin());

drop policy if exists "sari_admin_select_perfis" on public.perfis;
create policy "sari_admin_select_perfis"
  on public.perfis for select
  to authenticated
  using (public.sou_admin());

-- 3) Limpeza da conta de teste criada na verificação de 2026-12-13
--    (matrícula fictícia 2099000ISINF0001; não toca em nenhum aluno real)
delete from public.agendamentos where matricula = '2099000ISINF0001';
delete from public.restricoes   where matricula = '2099000ISINF0001';
delete from public.faltas       where matricula = '2099000ISINF0001';
delete from public.perfis       where matricula = '2099000ISINF0001';
delete from auth.users          where email = '2099000isinf0001@aluno.sari.app';
