-- Onboarding atómico: crea configuración, cuentas, categorías por defecto, feriados y sueldo.
-- La fila en `settings` marca el onboarding como completo.
create or replace function public.complete_onboarding(payload jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  acc jsonb;
  acc_id uuid;
  default_acc uuid;
  salary_acc uuid;
  salary_cat uuid;
  salary_id uuid;
  keys jsonb := '{}'::jsonb;
begin
  if uid is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;
  if exists (select 1 from public.settings where user_id = uid) then
    raise exception 'El onboarding ya fue completado' using errcode = '23505';
  end if;
  if jsonb_array_length(coalesce(payload -> 'accounts', '[]')) = 0 then
    raise exception 'Se necesita al menos una cuenta';
  end if;

  for acc in select * from jsonb_array_elements(payload -> 'accounts') loop
    insert into public.accounts (user_id, name, type, closing_day, payment_day, sort)
    values (
      uid, acc ->> 'name', acc ->> 'type',
      (acc ->> 'closing_day')::smallint, (acc ->> 'payment_day')::smallint,
      coalesce((acc ->> 'sort')::int, 0)
    )
    returning id into acc_id;
    keys := keys || jsonb_build_object(acc ->> 'key', acc_id);
    if coalesce((acc ->> 'is_default')::boolean, false) then
      default_acc := acc_id;
    end if;
  end loop;

  insert into public.settings (user_id, opening_balance, opening_date, usd_to_pen, min_balance_alert, default_account_id)
  values (
    uid,
    (payload ->> 'opening_balance')::numeric,
    (payload ->> 'opening_date')::date,
    coalesce((payload ->> 'usd_to_pen')::numeric, 3.75),
    coalesce((payload ->> 'min_balance_alert')::numeric, 0),
    default_acc
  );

  insert into public.categories (user_id, name, kind, color, icon, sort)
  select uid, c ->> 'name', c ->> 'kind', c ->> 'color', c ->> 'icon', (ord - 1)::int
  from jsonb_array_elements(coalesce(payload -> 'categories', '[]')) with ordinality as t (c, ord)
  on conflict (user_id, kind, name) do nothing;

  insert into public.holidays (user_id, date, name)
  select uid, (h ->> 'date')::date, h ->> 'name'
  from jsonb_array_elements(coalesce(payload -> 'holidays', '[]')) as t (h)
  on conflict (user_id, date) do nothing;

  if payload -> 'salary' is not null and jsonb_typeof(payload -> 'salary') = 'object' then
    salary_acc := coalesce((keys ->> (payload -> 'salary' ->> 'account_key'))::uuid, default_acc);
    select id into salary_cat from public.categories
      where user_id = uid and kind = 'income' and name = 'Sueldo';
    insert into public.scheduled_items
      (user_id, kind, description, amount, currency, category_id, account_id, rule, params, start_date, is_salary)
    values (
      uid, 'income', 'Sueldo', (payload -> 'salary' ->> 'amount')::numeric, 'PEN',
      salary_cat, salary_acc, 'penultimate_business_day', '{}'::jsonb,
      (payload ->> 'opening_date')::date, true
    )
    returning id into salary_id;
    insert into public.salary_history (user_id, scheduled_id, effective_from, amount)
    values (uid, salary_id, (payload ->> 'opening_date')::date, (payload -> 'salary' ->> 'amount')::numeric);
  end if;
end $$;

revoke all on function public.complete_onboarding(jsonb) from public, anon;
grant execute on function public.complete_onboarding(jsonb) to authenticated;
