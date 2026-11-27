-- Mis Finanzas · esquema inicial (solo estructura, sin datos).
-- Montos en numeric(12,2). Fechas de calendario en `date` (zona America/Lima la resuelve la app).

-- ───────────── Cuentas ─────────────
create table public.accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 60),
  type         text not null check (type in ('cash', 'bank', 'credit_card', 'cts')),
  closing_day  smallint check (closing_day between 1 and 31),
  payment_day  smallint check (payment_day between 1 and 31),
  archived     boolean not null default false,
  sort         integer not null default 0,
  created_at   timestamptz not null default now(),
  constraint accounts_card_days check (
    type <> 'credit_card' or (closing_day is not null and payment_day is not null)
  )
);
create index accounts_user_idx on public.accounts (user_id);

-- ───────────── Configuración (1 fila por usuario; su existencia = onboarding completo) ─────────────
create table public.settings (
  user_id             uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  opening_balance     numeric(12,2) not null,
  opening_date        date not null,
  usd_to_pen          numeric(10,4) not null default 3.75 check (usd_to_pen > 0),
  min_balance_alert   numeric(12,2) not null default 0,
  default_account_id  uuid references public.accounts (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ───────────── Categorías ─────────────
create table public.categories (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name               text not null check (length(trim(name)) between 1 and 40),
  kind               text not null check (kind in ('expense', 'income')),
  color              text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  icon               text not null default 'tag',
  -- Gasto variable mensual estimado manual (si es null se usa el promedio de 3 meses).
  estimate_override  numeric(12,2) check (estimate_override >= 0),
  archived           boolean not null default false,
  sort               integer not null default 0,
  created_at         timestamptz not null default now(),
  unique (user_id, kind, name)
);
create index categories_user_idx on public.categories (user_id);

-- ───────────── Programados ─────────────
create table public.scheduled_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('income', 'expense')),
  description   text not null check (length(trim(description)) between 1 and 80),
  amount        numeric(12,2) not null check (amount > 0),
  currency      text not null default 'PEN' check (currency in ('PEN', 'USD')),
  category_id   uuid references public.categories (id) on delete set null,
  account_id    uuid not null references public.accounts (id) on delete restrict,
  rule          text not null check (rule in ('fixed_day', 'penultimate_business_day', 'last_business_day', 'weekly', 'yearly')),
  params        jsonb not null default '{}'::jsonb,
  start_date    date not null,
  end_date      date,
  installments  integer check (installments > 0),
  is_salary     boolean not null default false,
  -- gratificacion / cts / null: para reglas especiales de ingresos excepcionales previstos
  special       text check (special in ('gratificacion', 'cts')),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index scheduled_items_user_idx on public.scheduled_items (user_id);

-- Historial de montos (sueldo u otro programado cuyo monto cambia desde una fecha).
create table public.salary_history (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scheduled_id    uuid not null references public.scheduled_items (id) on delete cascade,
  effective_from  date not null,
  amount          numeric(12,2) not null check (amount > 0),
  created_at      timestamptz not null default now(),
  unique (scheduled_id, effective_from)
);
create index salary_history_user_idx on public.salary_history (user_id);

create table public.scheduled_skips (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scheduled_id     uuid not null references public.scheduled_items (id) on delete cascade,
  occurrence_date  date not null,
  created_at       timestamptz not null default now(),
  unique (scheduled_id, occurrence_date)
);
create index scheduled_skips_user_idx on public.scheduled_skips (user_id);

-- ───────────── Ingresos excepcionales puntuales ─────────────
create table public.expected_incomes (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description            text not null check (length(trim(description)) between 1 and 80),
  amount                 numeric(12,2) not null check (amount > 0),
  currency               text not null default 'PEN' check (currency in ('PEN', 'USD')),
  date                   date not null,
  account_id             uuid not null references public.accounts (id) on delete restrict,
  subcategory            text not null default 'otro' check (subcategory in ('venta', 'reembolso', 'freelance', 'regalo', 'otro')),
  note                   text,
  status                 text not null default 'expected' check (status in ('expected', 'received', 'discarded')),
  include_in_projection  boolean not null default true,
  destination            text check (destination in ('debt', 'savings', 'free')),
  destination_scheduled_id uuid references public.scheduled_items (id) on delete set null,
  created_at             timestamptz not null default now()
);
create index expected_incomes_user_idx on public.expected_incomes (user_id);

-- ───────────── Movimientos ─────────────
create table public.transactions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date                date not null,
  kind                text not null check (kind in ('income', 'expense', 'adjustment')),
  -- income/expense: > 0. adjustment: con signo (≠ 0).
  amount              numeric(12,2) not null,
  currency            text not null default 'PEN' check (currency in ('PEN', 'USD')),
  category_id         uuid references public.categories (id) on delete set null,
  account_id          uuid not null references public.accounts (id) on delete restrict,
  note                text check (length(note) <= 200),
  scheduled_id        uuid references public.scheduled_items (id) on delete set null,
  occurrence_date     date,
  -- Monto estimado del programado al confirmarlo (para mostrar diferencia, p. ej. gratificación).
  estimated_amount    numeric(12,2),
  expected_income_id  uuid references public.expected_incomes (id) on delete set null,
  created_at          timestamptz not null default now(),
  constraint transactions_amount_sign check (
    (kind = 'adjustment' and amount <> 0) or (kind <> 'adjustment' and amount > 0)
  ),
  constraint transactions_occurrence check (scheduled_id is null or occurrence_date is not null),
  unique (scheduled_id, occurrence_date)
);
create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_account_idx on public.transactions (account_id);

-- ───────────── Feriados (editables) ─────────────
create table public.holidays (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);

-- ───────────── Presupuestos ─────────────
create table public.budgets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id     uuid not null references public.categories (id) on delete cascade,
  monthly_amount  numeric(12,2) not null check (monthly_amount > 0),
  created_at      timestamptz not null default now(),
  unique (user_id, category_id)
);
