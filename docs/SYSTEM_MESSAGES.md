# 🎯 Sistema de Mensajes Configurables

## 📝 Descripción

Este sistema permite administrar mensajes y ventanas emergentes de forma centralizada desde el panel de administración. Los mensajes se almacenan en la base de datos y pueden incluir información de contacto como WhatsApp y Email.

## 🚀 Instalación

### 1. Ejecutar la migración de base de datos

Ve a tu panel de Supabase → **SQL Editor** y ejecuta el archivo:
```
migrations/create_system_messages.sql
```

Esto creará:
- ✅ Tabla `system_messages`
- ✅ Índices para búsquedas rápidas
- ✅ Trigger para actualizar timestamps automáticamente
- ✅ Mensaje por defecto para desactivación de clientes

### 2. Verificar que la tabla se creó correctamente

Ejecuta esta query en Supabase:
```sql
SELECT * FROM system_messages;
```

Deberías ver un registro con la clave `client_deactivation`.

## 📍 Ubicaciones de los Archivos

```
src/
├── app/
│   ├── api/
│   │   └── admin/
│   │       └── system-messages/
│   │           └── route.ts                  # API CRUD para mensajes
│   └── [locale]/
│       └── dashboard/
│           ├── clients/
│           │   └── page.tsx                  # Modal de contacto para clientes
│           └── settings/
│               └── system-messages/
│                   └── page.tsx              # Página de administración
└── lib/
    └── server/
        └── client-services.ts                # Actualizado para no borrar servicios
```

## 🎨 Cómo Usar

### Para Administradores

1. **Acceder al maestro de mensajes:**
   - Navega a: `/dashboard/settings/system-messages`

2. **Crear nuevo mensaje:**
   - Click en "Nuevo Mensaje"
   - Completa los campos:
     - **Clave Única:** Identificador interno (ej: `client_deactivation`)
     - **Título:** Título del modal
     - **Mensaje:** Contenido del mensaje
     - **WhatsApp:** Número de contacto (ej: `+57 300 1234567`)
     - **Email:** Email de contacto
   - Marca si quieres mostrar WhatsApp/Email
   - Guarda

3. **Editar mensaje existente:**
   - Click en el ícono de editar ✏️
   - Modifica los campos que necesites
   - Guarda los cambios

4. **Cambiar número de WhatsApp:**
   - Edita el mensaje `client_deactivation`
   - Actualiza el campo "WhatsApp"
   - El cambio se reflejará inmediatamente en el modal

### Para Clientes

Cuando un cliente intenta desactivar su cuenta:
1. Se muestra un modal con el mensaje configurado
2. Aparece el número de WhatsApp como botón clickeable
3. Al hacer clic, abre WhatsApp web/app automáticamente
4. El cliente NO puede desactivar directamente su cuenta

### Para el Desarrollo

**Usar un mensaje en tu código:**

```typescript
// Cargar mensaje por clave
const [message, setMessage] = useState<any>(null)

useEffect(() => {
  const fetchMessage = async () => {
    const res = await fetch('/api/admin/system-messages?key=client_deactivation')
    if (res.ok) {
      const data = await res.json()
      setMessage(data.message)
    }
  }
  fetchMessage()
}, [])

// Usar el mensaje
{message && (
  <div>
    <h3>{message.title}</h3>
    <p>{message.message}</p>
    {message.show_whatsapp && message.contact_whatsapp && (
      <a href={`https://wa.me/${message.contact_whatsapp.replace(/\s+/g, '').replace('+', '')}`}>
        {message.contact_whatsapp}
      </a>
    )}
  </div>
)}
```

## 🔑 Claves de Mensajes Disponibles

| Clave | Descripción | Ubicación |
|-------|-------------|-----------|
| `client_deactivation` | Mensaje cuando un cliente intenta desactivar su cuenta | `/dashboard/clients` |

## 🛠️ API Endpoints

### GET `/api/admin/system-messages`
Obtener todos los mensajes
```typescript
const res = await fetch('/api/admin/system-messages')
const data = await res.json()
// data.messages: Array de mensajes
```

### GET `/api/admin/system-messages?key=XXX`
Obtener un mensaje específico
```typescript
const res = await fetch('/api/admin/system-messages?key=client_deactivation')
const data = await res.json()
// data.message: Objeto del mensaje
```

### POST `/api/admin/system-messages`
Crear nuevo mensaje
```typescript
const res = await fetch('/api/admin/system-messages', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    key: 'my_message',
    title: 'Título',
    message: 'Contenido',
    contact_whatsapp: '+57 300 1234567',
    show_whatsapp: true,
    is_active: true
  })
})
```

### PUT `/api/admin/system-messages`
Actualizar mensaje existente
```typescript
const res = await fetch('/api/admin/system-messages', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    id: 'uuid-del-mensaje',
    title: 'Nuevo Título',
    contact_whatsapp: '+57 300 9999999'
  })
})
```

### DELETE `/api/admin/system-messages?id=XXX`
Eliminar mensaje
```typescript
const res = await fetch('/api/admin/system-messages?id=uuid-del-mensaje', {
  method: 'DELETE'
})
```

## 🎯 Estructura de la Tabla

```sql
CREATE TABLE system_messages (
    id UUID PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,      -- Identificador único
    title TEXT NOT NULL,                   -- Título del modal
    message TEXT NOT NULL,                 -- Contenido del mensaje
    contact_whatsapp VARCHAR(50),          -- Número WhatsApp
    contact_email VARCHAR(100),            -- Email de contacto
    show_whatsapp BOOLEAN DEFAULT true,    -- Mostrar WhatsApp
    show_email BOOLEAN DEFAULT false,      -- Mostrar Email
    is_active BOOLEAN DEFAULT true,        -- Mensaje activo
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
);
```

## 💡 Ejemplos de Uso

### Agregar nuevo tipo de mensaje

1. Crear el mensaje en el panel:
   ```
   Clave: maintenance_alert
   Título: Mantenimiento Programado
   Mensaje: El sistema estará en mantenimiento el próximo sábado...
   ```

2. Usar en tu código:
   ```typescript
   const res = await fetch('/api/admin/system-messages?key=maintenance_alert')
   const data = await res.json()
   const msg = data.message
   ```

### Mostrar notificación global

```typescript
const [systemAlert, setSystemAlert] = useState(null)

useEffect(() => {
  fetch('/api/admin/system-messages?key=global_alert')
    .then(res => res.json())
    .then(data => {
      if (data.message?.is_active) {
        setSystemAlert(data.message)
      }
    })
}, [])

return (
  <>
    {systemAlert && (
      <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
        <h4>{systemAlert.title}</h4>
        <p>{systemAlert.message}</p>
      </div>
    )}
    {/* resto de tu componente */}
  </>
)
```

## 🔒 Permisos

- ✅ **Administradores**: Pueden crear, editar y eliminar mensajes
- ✅ **Clientes**: Solo pueden ver los mensajes en modales
- ❌ Los mensajes NO se pueden editar desde el frontend del cliente

## 📞 Soporte

Si necesitas ayuda con este sistema, contacta al equipo de desarrollo.
