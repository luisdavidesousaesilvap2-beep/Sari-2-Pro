-- SARI 2 PRO — trava das 10h (regra pedida pelo Luis em 2026-12-13)
-- Rodar no SQL Editor do Supabase, projeto sari-2-pro.
-- Pode rodar mais de uma vez sem quebrar. Não contém senhas nem chaves.
--
-- O que faz: aluno não consegue inserir, cancelar (delete) nem alterar
-- agendamento de dia passado, nem do dia de hoje a partir das 10h da manhã
-- (horário de Pedro II/PI, America/Fortaleza). Os outros dias seguem abertos.
-- Admin NÃO é bloqueado (check-in quitado/hora_entrada e painel continuam).
-- Nenhum dado existente é apagado.
--
-- Como funciona: políticas RESTRITIVAS (as permissivas atuais continuam
-- valendo; estas só somam a condição do horário para quem não é admin).

-- Função auxiliar: o prazo daquele dia ainda está aberto?
create or replace function public.prazo_agendamento_aberto(p_data date)
returns boolean
language sql
stable
as $$
  select p_data > (now() at time zone 'America/Fortaleza')::date
      or (
        p_data = (now() at time zone 'America/Fortaleza')::date
        and extract(hour from (now() at time zone 'America/Fortaleza')) < 10
      );
$$;

-- Reservar: só dentro do prazo (admin liberado)
drop policy if exists "sari_trava_10h_insert" on public.agendamentos;
create policy "sari_trava_10h_insert"
  on public.agendamentos as restrictive for insert
  to authenticated
  with check (
    public.sou_admin()
    or public.prazo_agendamento_aberto(data::date)
  );

-- Cancelar: só dentro do prazo (admin liberado)
drop policy if exists "sari_trava_10h_delete" on public.agendamentos;
create policy "sari_trava_10h_delete"
  on public.agendamentos as restrictive for delete
  to authenticated
  using (
    public.sou_admin()
    or public.prazo_agendamento_aberto(data::date)
  );

-- Alterar: aluno só dentro do prazo; admin sempre (check-in na portaria)
drop policy if exists "sari_trava_10h_update" on public.agendamentos;
create policy "sari_trava_10h_update"
  on public.agendamentos as restrictive for update
  to authenticated
  using (
    public.sou_admin()
    or public.prazo_agendamento_aberto(data::date)
  )
  with check (
    public.sou_admin()
    or public.prazo_agendamento_aberto(data::date)
  );
