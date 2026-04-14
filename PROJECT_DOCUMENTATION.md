# ScaleHackerLab / Portal MT Agencia — Documentación del Proyecto

## 1) Resumen ejecutivo

Este repositorio contiene un **portal multi-tenant** construido con **Next.js 15 (App Router)** + **TypeScript**.

- La **UI** vive en `src/app` y `src/components`.
- El **backend** se implementa con **API Routes del App Router** en `src/app/api/*`.
- La **autenticación** se hace con **Supabase Auth** (cookies `sb-<projectId>-*`).
- El acceso a datos usa dos enfoques:
  - **PostgreSQL directo (pg Pool)** vía `src/lib/server/db.ts`.
  - **Supabase Admin client** (service role) para algunos endpoints (`src/lib/supabase/admin.ts`).
- El módulo más completo actualmente es **Soporte / Tickets** (listado, detalle, comentarios, adjuntos, notificaciones hacia n8n).

## 2) Stack técnico

- **Runtime**: Node.js (requerido `>= 20` según `package.json`).
- **Framework**: Next.js `15.5.x`, React `19`.
- **Estilos/UI**:
  - TailwindCSS
  - Componentes tipo shadcn (Radix UI + utilidades)
  - `lucide-react`, `@heroicons/react`
- **DB**:
  - PostgreSQL (conexión por `DATABASE_URL`) usando `pg`.
  - Supabase (Auth + Storage + DB) usando `@supabase/ssr` y `@supabase/supabase-js`.
- **Notificaciones/Automatización**:
  - Webhooks a **n8n** (ej. eventos de tickets y creación de usuarios).

## 3) Estructura del repo (carpetas importantes)

Dentro de `ScaleHackerLab/`:

- `src/app/`
  - Rutas/páginas Next (App Router).
  - `src/app/api/*`: endpoints del backend.
  - `src/app/dashboard/*`: vistas del panel (soporte, admin, clientes, etc.).
- `src/components/`
  - Layout del dashboard (`DashboardLayout.tsx`), tablas, modales, UI components.
- `src/lib/`
  - `server/db.ts`: Pool de PostgreSQL + timeouts.
  - `supabase/*`: clientes Supabase para browser/SSR/admin.
  - `tickets/notifyTicketChange.ts`: envío de eventos a n8n.
  - `permissions.tsx`: RBAC en frontend (provider + gate).
- `database/`
  - Scripts SQL (hay **varios esquemas**; ver sección “Base de datos y schema”).
- `scripts/`
  - `patch-worker.mjs`: parche para Cloudflare/OpenNext.
  - `cf-build.sh`: build para Cloudflare Pages (legacy).
- `Dockerfile`
  - Build y runtime para producción (Next standalone).
- `wrangler.toml`, `open-next.config.ts`
  - Config para deploy en Cloudflare Pages con OpenNext.

## 4) Entrypoints (App)

- **Root**: `src/app/page.tsx`
  - Redirige a `/login`.
- **Layout global**: `src/app/layout.tsx`
  - Incluye `PermissionsProvider` y `Toaster`.
- **Dashboard**: rutas bajo `src/app/dashboard/*`.

## 5) Variables de entorno (importante)

### 5.1. Variables mínimas esperadas

- `DATABASE_URL`
  - Conexión a PostgreSQL (usada por `pg` en `src/lib/server/db.ts`).
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
  - Usada por `supabaseAdmin` (server-side, privilegios altos).
- `NEXT_PUBLIC_API_ORIGIN`
  - **Requerida por `next.config.mjs`**; si falta, el build falla.

### 5.2. Variables adicionales observadas

- Cookies / debugging:
  - `NEXT_PUBLIC_COOKIE_DOMAIN` (para setear cookies con domain compartido)
  - `AUTH_DEBUG` (si `1`/`true`, logs de auth en server)
- Pool de Postgres:
  - `PG_POOL_MAX`, `PG_IDLE_TIMEOUT_MS`, `PG_CONN_TIMEOUT_MS`, `PG_MAX_USES`
  - `PG_STATEMENT_TIMEOUT`, `PG_LOCK_TIMEOUT`, `PG_IDLE_TX_TIMEOUT`
- Integraciones:
  - `N8N_TICKET_EVENT_WEBHOOK_URL` (si no se define, fallback a URL por defecto)

### 5.3. Nota crítica de seguridad

En este repo existe un `.env.example` que **contiene valores sensibles** (keys y URLs reales). Además hay scripts con credenciales hardcodeadas.

- **Recomendación**:
  - Rotar/revocar esas keys y mover todo a secretos del entorno.
  - Evitar comitear `.env*` con secretos.

## 6) Autenticación (Supabase) y manejo de cookies

### 6.1. Concepto

Se usa Supabase Auth. El navegador guarda cookies con prefijo:

- `sb-<SUPABASE_PROJECT_ID>-*`

El `SUPABASE_PROJECT_ID` se deriva de `NEXT_PUBLIC_SUPABASE_URL`.

### 6.2. Middleware global: limpieza de cookies

Archivo: `src/middleware.ts`

- No intercepta `/api/*`.
- Para páginas, crea un `createServerClient` y ejecuta `supabase.auth.getUser()`.
- **Auto-clean**: borra cookies `sb-*` que no pertenezcan al proyecto actual.

Esto está pensado para evitar “cookies pegadas” entre ambientes/proyectos.

### 6.3. Endpoints de auth principales

- `POST /api/auth/login`
  - `supabase.auth.signInWithPassword`.
  - Setea cookies devueltas por Supabase.
  - Auto-clean adicional de cookies `sb-*` “ajenas”.
  - Incluye CORS y `Cache-Control: no-store`.

- `GET /api/auth/me`
  - Usa `supabase.auth.getSession()`.
  - Si `401` retorna `{ success: false }`.
  - Busca el usuario en tabla `users` (Postgres) y devuelve:
    - `id`, `email`, `name`, `role`, `companyId`, `companyName`.

- `POST /api/auth/logout`
  - `supabase.auth.signOut()`.
  - Setea cookies (según lo devuelto por Supabase) para invalidar sesión.

- `POST /api/auth/cleanup`
  - Borra **todas** las cookies `sb-*`.
  - Útil antes de login para “resetear” sesión corrupta.

### 6.4. Forgot password

- `POST /api/auth/forgot-password`
  - Genera link recovery con `supabase.auth.admin.generateLink`.
  - Envía el link por webhook a n8n (`/webhook/reset-password`).

- `POST /api/auth/change-password`
  - Valida `currentPassword` via `supabase.auth.signInWithPassword`.
  - Cambia password con `supabaseAdmin.auth.admin.updateUserById`.

## 7) Multi-tenancy (empresas)

Hay varias fuentes de `company_id`:

- `user.user_metadata.company_id` en Supabase.
- Tabla `users` en Postgres (`company_id`).

En tickets, además existe lógica para **resolver company** por:

- Headers/cookies (`x-company`, `company`, `company_id`).
- Dominio del email.
- Matching flexible en columnas de `companies`.

## 8) Capa de datos

### 8.1. PostgreSQL directo (pg Pool)

Archivo: `src/lib/server/db.ts`

- Crea un `Pool` con `DATABASE_URL`.
- Aplica timeouts por conexión:
  - `statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout`.
- Cachea el pool en `global.__pgPool`.

**La mayoría de endpoints de tickets usan este pool**.

### 8.2. Supabase Admin client

Archivo: `src/lib/supabase/admin.ts`

- `supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)`
- Se usa para:
  - CRUD sobre `companies`, `users` (tabla)
  - `supabaseAdmin.auth.admin.createUser()` (crear usuario en Auth)
  - Storage (`supabaseStorage = supabaseAdmin`)

## 9) Módulos funcionales

## 9.1. Soporte / Tickets

### Frontend

- `src/app/dashboard/support/page.tsx`
  - Carga `/api/auth/me` y luego `/api/tickets`.
  - KPI cards + filtros (estado, compañía, agente).
  - Abre detalle en `/dashboard/support/ticket/[id]`.

- `src/app/dashboard/support/ticket/[id]/page.tsx`
  - Carga:
    - `GET /api/tickets/:id`
    - `GET /api/tickets/:id/comments`
    - `GET /api/tickets/ticket-reasons`
    - `GET /api/tickets/agents`
  - Permite editar, adjuntar archivos, comentar.
  - Tiene lógica de auto-aprobación de “solucionado” (client-side) y también existe una auto-aprobación programada en el backend.

### Backend

- `GET /api/tickets`
  - Determina rol vía `user_metadata.role`.
  - Permite filtrar por `companyId`, `agentId`, `status`.

- `GET /api/tickets/:id`
  - Verifica permisos:
    - admin: acceso amplio
    - no-admin: restringe por `companyId` o si es assigned/owner.

- `PATCH /api/tickets/:id`
  - Acepta `multipart/form-data` (para adjuntos) o JSON.
  - Sube archivos a Supabase Storage bucket `tickets/attachments/*`.
  - Si cambia status: inserta comentario de auditoría.
  - Si status = `SOLUCIONADO`, programa auto-aprobación a `APROBADO CLIENTE` (setTimeout server).
  - Llama a `notifyTicketChange`.

- `GET/POST /api/tickets/:id/comments`
  - Inserta comentario.
  - Cambia estado automáticamente:
    - si comenta cliente => `ESPERA AGENTE`
    - si comenta agente/admin => `ESPERA CLIENTE`
  - Llama a `notifyTicketChange`.

- `GET /api/tickets/agents`
  - Lista usuarios donde `user_type` in (`administrador`, `agente`).

- `GET /api/tickets/ticket-reasons`
  - Lista categorías/subcategorías y prioridades asociadas.

### Notificaciones de tickets

Archivo: `src/lib/tickets/notifyTicketChange.ts`

- Obtiene snapshot “before/after” del ticket desde Postgres.
- Calcula cambios.
- Determina destinatarios (cliente/agente) según rol del actor y asignación.
- Envía webhooks a n8n:
  - `N8N_TICKET_EVENT_WEBHOOK_URL` o fallback a `https://n8n.mt-agencia.com/webhook/ticket-event`.

## 9.2. Admin (usuarios / compañías)

- UI: `src/app/dashboard/admin/page.tsx`.
- API:
  - `GET/POST /api/admin/users`
    - Verifica permisos con `getUserFromRequest()` + lookup en tabla `users`.
    - `POST` crea empresa si no existe.
    - Crea usuario en Supabase Auth y también inserta en tabla `users`.
    - Notifica a n8n (`/webhook/usuario-creado`).
  - `GET /api/admin/companies`
    - Lista compañías (Supabase service role).

## 10) Base de datos y schema (estado real vs scripts)

En `database/` hay **múltiples scripts** que no están 100% alineados entre sí.

Lo que el código sugiere como esquema “real” para Tickets:

- `tickets` con campos como:
  - `reason_id`, `priority_id`, `assigned_to_user_id`, `attachments`, `sla_due_date`, `closed_at`, `resolved_at`.
- `ticket_comments` incluye columnas como:
  - `author_name`, `is_internal`.
- `agent_assignments` parece tener `category` y en algunos lugares se referencia también `subcategory`.
- Existe `ticket_reason_priorities` (tabla puente) usada en queries.

Hay scripts como:

- `base-schema.sql`: esquema amplio (companies/users/customers/tickets/deals/etc.).
- `02 - enhanced-schema-v3.sql`: recrea schema completo (incluye módulo soporte simplificado).
- `support-system-schema.sql`: schema “AI-powered” mucho más grande (incluye teams, KB, escalations).
- `QUICK_FIX_RUN_IN_SUPABASE.sql`: migraciones rápidas (ADD COLUMN) para alinear campos.

**Recomendación práctica**: definir un único “source of truth” y/o migraciones versionadas, porque hoy conviven definiciones distintas.

## 11) Ejecutar en local

### 11.1. Requisitos

- Node.js `>= 20`
- Acceso a una DB Postgres (o Supabase con pooler)
- Variables de entorno configuradas (idealmente `.env.local`, no commiteado)

### 11.2. Instalación

```bash
npm install
```

### 11.3. Configuración de entorno

Existe `.env.example`, pero **no debería usarse tal cual** en entornos reales.

- Copia a `.env.local` y reemplaza por valores seguros.

### 11.4. Dev server

- Dev estándar:

```bash
npm run dev
```

- Dev con subdominios y HTTPS (se usan scripts en `package.json`):

```bash
npm run dev:local
```

Esto levanta 2 instancias:

- `dev:api`: `api.mt-agencia.com` en puerto `3001` con `--experimental-https` (certs en `./certs`).
- `dev:clientes`: `clientes.mt-agencia.com` en puerto `3000` con `--experimental-https`.

Hay scripts PowerShell (`add-dev-hosts.ps1`, `start-dev.ps1`) orientados a Windows.

En macOS, el equivalente sería:

- Agregar entradas en `/etc/hosts`:
  - `127.0.0.1 api.mt-agencia.com`
  - `127.0.0.1 clientes.mt-agencia.com`
- Generar certificados para esos dominios (ej. `mkcert`) y ubicarlos como `certs/dev-key.pem` y `certs/dev-cert.pem`.

## 12) Deploy

### 12.1. Docker (Next standalone)

`Dockerfile` compila y corre Next en modo standalone.

- Build args usados:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `DATABASE_URL`
  - `NEXT_PUBLIC_API_ORIGIN`

### 12.2. GitHub Actions → AWS

Workflow: `.github/workflows/aws.yml`

- En `staging` y `main` hace deploy por SSH en un host AWS.
- En el host corre `docker compose build backend` y `docker compose up -d backend`.

*(El `docker-compose.yml` no está en este repo; parece vivir en `/home/ubuntu/infra/...` en el server.)*

### 12.3. Cloudflare Pages + OpenNext

- `open-next.config.ts` y `wrangler.toml` sugieren deploy a Cloudflare Pages.
- `scripts/patch-worker.mjs` genera un wrapper para:
  - Servir assets con cache immutable.
  - Proxy `/api/*` hacia `API_ORIGIN`.

## 13) Observaciones / puntos a mejorar

- **Seguridad**:
  - Hay secretos en `.env.example` y scripts (por ejemplo `scripts/sync-auth-from-users.ts`).
  - Recomendado: rotar credenciales y mover todo a secretos.

- **Esquema DB**:
  - Hay divergencias entre scripts y lo que el código consulta.
  - Recomendado: migraciones controladas (ej. `migrations/` con versión) y un schema único.

- **Roles / permisos**:
  - Hay RBAC en `src/lib/permissions.tsx` (frontend), y checks ad-hoc en endpoints.
  - Recomendado: centralizar un “auth context” server-side (role + companyId + canSeeAllCompanies).

---

## Estado

Documento generado a partir del análisis del código y configuración existente en el repo.
