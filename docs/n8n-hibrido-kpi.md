# N8N Hibrido KPI + Tickets + Budget

## 1) Function node

En el nodo `Construir Email`, reemplaza `functionCode` por el contenido de:

- `C:\Users\earan\Documents\GitHub\ScaleHackerLab\tmp_n8n_function_code.js`

Ese script ya soporta:
- Webhook tickets (`event` ticket_*).
- Webhook budget (`event = budget_execution_threshold`).
- KPI por tabla (`type` = `kpi_*` o `proposal|approval|rejection`, usando `sent_to`).

## 2) Nodos a agregar

1. `Schedule Trigger`
- Nombre: `Cada 5 minutos`
- Intervalo: cada 5 minutos.

2. `Postgres` (query)
- Nombre: `Leer KPI pendientes`
- Operación: `Execute Query`
- SQL:

```sql
SELECT *
FROM kpi_notifications
WHERE read_at IS NULL
ORDER BY created_at ASC
LIMIT 200;
```

3. `Postgres` (query)
- Nombre: `Marcar KPI leido`
- Operación: `Execute Query`
- SQL:

```sql
UPDATE kpi_notifications
SET read_at = NOW(),
    read = TRUE
WHERE id::text = '{{ $json.meta.notificationId || "" }}';
```

## 3) Conexiones

- `Webhook` -> `Construir Email` (ya existe).
- `Cada 5 minutos` -> `Leer KPI pendientes`.
- `Leer KPI pendientes` -> `Construir Email`.
- `Construir Email` -> `Send an email` (ya existe).
- `Send an email` -> `Marcar KPI leido`.

## 4) Importante

- En los nodos Postgres configura tus credenciales de Supabase/Postgres.
- El update de `Marcar KPI leido` no afecta tickets/budget porque `notificationId` viene null en esos eventos.
- Si quieres fallback: conecta también `Send a message1` -> `Marcar KPI leido`.
