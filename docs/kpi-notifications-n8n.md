# KPI Notifications -> N8N Integration

This project queues KPI outbound notifications in `kpi_notifications`.
N8N should poll unread rows, send email, and mark them as processed.

## Poll query

```sql
SELECT *
FROM kpi_notifications
WHERE read_at IS NULL
ORDER BY created_at ASC
LIMIT 200;
```

## Supported `type` values

- `kpi_creation`
- `kpi_approval_request`
- `kpi_closure`
- `kpi_modification`
- `kpi_partial_alert`
- `kpi_rejection`

## Suggested N8N flow

1. Trigger every 5 minutes (or use Supabase DB webhook).
2. Query `kpi_notifications` with `read_at IS NULL`.
3. Switch by `type` and build subject/body.
4. Send to `sent_to`.
5. Mark as processed:

```sql
UPDATE kpi_notifications
SET read_at = NOW(),
    read = TRUE
WHERE id = $1;
```

## Payload columns used by N8N

- `id`
- `quarter_id`
- `client_id`
- `type`
- `sent_to`
- `sent_by`
- `message`
- `created_at`

## In-app alerts

Events with in-app alert (`kpi_creation`, `kpi_approval_request`, `kpi_closure`, `kpi_partial_alert`, `kpi_rejection`) are also inserted in `notifications` for dashboard bell alerts.

`kpi_modification` is queued only for email.
