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
3. **Authentication → Sign In / Providers → Email**: deja activado *Email* (magic link). Puedes desactivar *Confirm email* si quieres menos pasos; no afecta al magic link.
4. **Authentication → URL Configuration**:
   - *Site URL*: la URL de producción de Vercel (p. ej. `https://app-gastos-vic.vercel.app`).
   - *Redirect URLs*: agrega
     - `http://localhost:3000/auth/confirm`
     - `https://<tu-dominio-vercel>/auth/confirm`
     - `https://*-<tu-usuario-vercel>.vercel.app/auth/confirm` (previews, opcional)
5. (Opcional) **Authentication → Users → Add user**: o simplemente entra con tu correo desde `/login`.

Las migraciones SQL viven en `supabase/migrations/` (desde la Fase 3). Se pueden aplicar pegándolas en el
*SQL Editor* de Supabase o con la CLI (`supabase db push`).

## Deploy en Vercel

El repo está conectado a Vercel: cada push a `main` despliega. En **Vercel → Project → Settings →
Environment Variables** define (Production y Preview):

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (solo servidor) |
| `NEXT_PUBLIC_SITE_URL` | URL de producción (opcional) |

Tras cambiar variables hay que hacer *Redeploy*.

## Estructura

```
app/            rutas (login, auth/confirm, (app)/dashboard, …)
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
