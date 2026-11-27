# Mis Finanzas

App personal de gastos, ingresos programados y proyección de liquidez (PEN/USD, zona America/Lima).

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind 4 + shadcn/ui · Supabase (Postgres + Auth + RLS) · date-fns · zod · Recharts · Vitest.

## Requisitos

- Node 22 (`nvm use 22`)
- Un proyecto de Supabase

## Puesta en marcha local

```bash
npm install
cp .env.example .env.local   # completa las keys de Supabase
npm run dev                  # http://localhost:3000
```

Scripts: `npm run dev`, `npm run build`, `npm test`, `npm run typecheck`, `npm run lint`.

## Configurar Supabase (una sola vez)

1. Crea un proyecto en <https://supabase.com/dashboard> (región sugerida: `sa-east-1`, São Paulo).
2. **Project Settings → API**: copia `Project URL`, `anon public key` y `service_role key` a `.env.local`.
3. **Authentication → Users → Add user**: crea tu usuario con correo y contraseña (marca *Auto Confirm User*).
4. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**. Es una app de uso
   personal: el login es solo correo + contraseña y no existe pantalla de registro.

### Migraciones

Las migraciones viven en `supabase/migrations/` y **solo crean estructura** (tablas, RLS, funciones); no
insertan datos. Aplícalas en orden en *SQL Editor → New query* (o con `supabase db push`):

1. `0001_schema.sql` — tablas
2. `0002_rls.sql` — Row Level Security + validación de dueño en referencias
3. `0003_onboarding.sql` — función `complete_onboarding` (crea cuentas, categorías por defecto, feriados y sueldo)

Producción arranca vacía: los datos se ingresan desde la app (onboarding en el primer ingreso).

## Deploy en Vercel

El repo está conectado a Vercel: cada push a `main` despliega. En **Vercel → Project → Settings →
Environment Variables** define (Production y Preview):

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (solo servidor) |

Tras cambiar variables hay que hacer *Redeploy*.

## Estructura

```
app/            rutas (login, auth/signout, (app)/dashboard, …)
components/ui   componentes shadcn
lib/config.ts   zona horaria, locale, monedas
lib/format.ts   formato S/ 1,234.56 y dd/MM/yyyy
lib/supabase    clientes browser / server / proxy
lib/dates       (Fase 2) días hábiles, día de pago, recurrencias — funciones puras
lib/finance     (Fase 2) saldo, proyección, tarjetas — funciones puras
supabase/       migraciones y seed
tests/          Vitest
proxy.ts        (antes "middleware") refresca la sesión y protege rutas
```

Nota: `cacheComponents` de Next 16 está desactivado a propósito; todas las páginas son por usuario y dinámicas.
