-- Row Level Security: cada usuario solo ve y modifica sus propias filas.
do $$
declare t text;
begin
  foreach t in array array[
    'settings', 'accounts', 'categories', 'transactions', 'scheduled_items',
    'scheduled_skips', 'salary_history', 'holidays', 'budgets', 'expected_incomes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t || '_owner', t
    );
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Impide referenciar cuentas/categorías/programados de otro usuario (las FKs no pasan por RLS).
create or replace function public.assert_same_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  col text;
  ref_table text;
  ref_id uuid;
  owner uuid;
begin
  foreach col in array tg_argv loop
    ref_id := (to_jsonb(new) ->> col)::uuid;
    continue when ref_id is null;
    ref_table := case
      when col in ('account_id', 'default_account_id') then 'accounts'
      when col = 'category_id' then 'categories'
      when col in ('scheduled_id', 'destination_scheduled_id') then 'scheduled_items'
      when col = 'expected_income_id' then 'expected_incomes'
    end;
    execute format('select user_id from public.%I where id = $1', ref_table) into owner using ref_id;
    if owner is distinct from new.user_id then
      raise exception '% no pertenece al usuario', col using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

create trigger settings_owner before insert or update on public.settings
  for each row execute function public.assert_same_owner('default_account_id');
create trigger transactions_owner before insert or update on public.transactions
  for each row execute function public.assert_same_owner('account_id', 'category_id', 'scheduled_id', 'expected_income_id');
create trigger scheduled_items_owner before insert or update on public.scheduled_items
  for each row execute function public.assert_same_owner('account_id', 'category_id');
create trigger salary_history_owner before insert or update on public.salary_history
  for each row execute function public.assert_same_owner('scheduled_id');
create trigger scheduled_skips_owner before insert or update on public.scheduled_skips
  for each row execute function public.assert_same_owner('scheduled_id');
create trigger expected_incomes_owner before insert or update on public.expected_incomes
  for each row execute function public.assert_same_owner('account_id', 'destination_scheduled_id');
create trigger budgets_owner before insert or update on public.budgets
  for each row execute function public.assert_same_owner('category_id');
