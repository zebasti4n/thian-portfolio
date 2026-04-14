# Sistema de Relaciones Componentes - Perfiles - Roles

## 📋 Resumen

Este documento describe el sistema de relaciones entre componentes contratados, perfiles de usuario (internos y externos) y sus permisos asociados.

## 🗂️ Estructura de Tablas

### 1. **internal_profiles** - Perfiles Internos (Agentes)
Define los roles/perfiles de los usuarios internos de la agencia.

**Ejemplos:**
- CEO
- PLANNER
- TRAFFICKER
- PLATFORM SPECIALIST
- CONTENT DIRECTOR
- COMMUNITY MANAGER
- SEO SPECIALIST
- IA SPECIALIST
- ANALYTIC SPECIALIST

### 2. **external_profiles** - Perfiles Externos (Contactos de Cliente)
Define los tipos de contacto para usuarios externos (clientes).

**Ejemplos:**
- STRATEGY CONTACT (acceso estratégico)
- OPERATIONAL CONTACT (acceso operacional)
- ADMIN CONTACT (acceso administrativo)

### 3. **permission_types** - Tipos de Permisos
Define los permisos que se pueden asignar.

**Ejemplos:**
- VER (visualizar)
- EDITAR (modificar)
- CREAR (crear nuevo)
- ELIMINAR (borrar)
- ADMIN (administrador)
- NA (no aplica)

### 4. **component_internal_assignments** - Asignaciones Internas
Relaciona componentes de servicio con perfiles internos y sus permisos.

**Campos:**
- `component_id` → `service_components.id`
- `internal_profile_id` → `internal_profiles.id`
- `permission_type_id` → `permission_types.id`
- `active` → estado activo/inactivo

**Ejemplo de uso:**
```sql
-- El componente "COMITE INICIAL" es manejado por el perfil "CEO" con permiso "EDITAR"
{
  component: "COMITE INICIAL",
  internal_profile: "CEO",
  permission: "EDITAR"
}
```

### 5. **component_external_assignments** - Asignaciones Externas
Relaciona componentes de servicio con perfiles externos (clientes) y sus permisos.

**Campos:**
- `component_id` → `service_components.id`
- `external_profile_id` → `external_profiles.id`
- `permission_type_id` → `permission_types.id`
- `active` → estado activo/inactivo

**Ejemplo de uso:**
```sql
-- El componente "COMITE INICIAL" es visible para el perfil "STRATEGY CONTACT" con permiso "VER"
{
  component: "COMITE INICIAL",
  external_profile: "STRATEGY CONTACT",
  permission: "VER"
}
```

### 6. **user_internal_profiles** - Asignación de Perfiles a Usuarios Internos
Asigna perfiles internos a usuarios específicos (agentes).

**Campos:**
- `user_id` → `users.id`
- `internal_profile_id` → `internal_profiles.id`
- `active` → estado activo/inactivo

**Ejemplo de uso:**
```sql
-- El usuario "Juan Pérez" tiene el perfil "TRAFFICKER"
{
  user: "juan.perez@agency.com",
  internal_profile: "TRAFFICKER"
}
```

### 7. **user_external_profiles** - Asignación de Perfiles a Usuarios Externos
Asigna perfiles externos a contactos de clientes.

**Campos:**
- `user_id` → `users.id`
- `client_id` → `clients.id`
- `external_profile_id` → `external_profiles.id`
- `active` → estado activo/inactivo

**Ejemplo de uso:**
```sql
-- El usuario "Maria Garcia" del cliente "ABC Corp" tiene el perfil "STRATEGY CONTACT"
{
  user: "maria.garcia@abccorp.com",
  client: "ABC Corp",
  external_profile: "STRATEGY CONTACT"
}
```

## 🔄 Flujo de Asignación

### Para Usuarios Internos (Agentes):

1. **Usuario** → Tiene un perfil interno asignado
   ```
   users → user_internal_profiles → internal_profiles
   ```

2. **Componente** → Define qué perfil interno puede trabajar con él
   ```
   service_components → component_internal_assignments → internal_profiles + permission_types
   ```

3. **Resultado** → El usuario puede acceder al componente si tiene el perfil adecuado
   ```
   Si user.profile = component.required_profile → Acceso con el permiso definido
   ```

### Para Usuarios Externos (Clientes):

1. **Usuario Cliente** → Tiene un perfil externo asignado para su cliente
   ```
   users → user_external_profiles → external_profiles (para un cliente específico)
   ```

2. **Cliente** → Tiene componentes contratados
   ```
   clients → client_contracted_services → service_components
   ```

3. **Componente** → Define qué perfil externo puede ver/usar el componente
   ```
   service_components → component_external_assignments → external_profiles + permission_types
   ```

4. **Resultado** → El usuario cliente puede ver el componente si:
   - Su cliente tiene el componente contratado
   - Tiene un perfil externo que coincide con los asignados al componente
   ```
   Si user.external_profile = component.allowed_external_profile 
   Y client tiene componente contratado
   → Acceso con el permiso definido
   ```

## 📊 Queries Útiles

### Obtener componentes accesibles para un usuario interno:

```sql
SELECT 
  sc.name AS component_name,
  sc.category,
  sc.subcategory,
  pt.name AS permission
FROM users u
JOIN user_internal_profiles uip ON u.id = uip.user_id
JOIN component_internal_assignments cia ON uip.internal_profile_id = cia.internal_profile_id
JOIN service_components sc ON cia.component_id = sc.id
JOIN permission_types pt ON cia.permission_type_id = pt.id
WHERE u.id = 'user-uuid-here'
  AND uip.active = true
  AND cia.active = true;
```

### Obtener componentes contratados accesibles para un usuario cliente:

```sql
SELECT 
  sc.name AS component_name,
  sc.category,
  sc.subcategory,
  pt.name AS permission,
  c.name AS client_name
FROM users u
JOIN user_external_profiles uep ON u.id = uep.user_id
JOIN clients c ON uep.client_id = c.id
JOIN client_contracted_services ccs ON c.id = ccs.client_id
JOIN service_components sc ON ccs.component_id = sc.id
JOIN component_external_assignments cea ON sc.id = cea.component_id
JOIN permission_types pt ON cea.permission_type_id = pt.id
WHERE u.id = 'user-uuid-here'
  AND uep.external_profile_id = cea.external_profile_id
  AND uep.active = true
  AND cea.active = true;
```

### Obtener agentes asignados a un componente:

```sql
SELECT 
  u.name AS agent_name,
  u.email,
  ip.name AS profile_name,
  pt.name AS permission
FROM service_components sc
JOIN component_internal_assignments cia ON sc.id = cia.component_id
JOIN internal_profiles ip ON cia.internal_profile_id = ip.id
JOIN user_internal_profiles uip ON ip.id = uip.internal_profile_id
JOIN users u ON uip.user_id = u.id
JOIN permission_types pt ON cia.permission_type_id = pt.id
WHERE sc.id = 'component-uuid-here'
  AND cia.active = true
  AND uip.active = true;
```

### Obtener todos los componentes de un cliente con agentes asignados:

```sql
SELECT 
  c.name AS client_name,
  sc.name AS component_name,
  sc.category,
  u.name AS agent_name,
  ip.name AS agent_role,
  pt.name AS permission
FROM clients c
JOIN client_contracted_services ccs ON c.id = ccs.client_id
JOIN service_components sc ON ccs.component_id = sc.id
JOIN component_internal_assignments cia ON sc.id = cia.component_id
JOIN internal_profiles ip ON cia.internal_profile_id = ip.id
JOIN user_internal_profiles uip ON ip.id = uip.internal_profile_id
JOIN users u ON uip.user_id = u.id
JOIN permission_types pt ON cia.permission_type_id = pt.id
WHERE c.id = 'client-uuid-here'
  AND cia.active = true
  AND uip.active = true
ORDER BY sc.category, sc.subcategory, sc.name;
```

## 🚀 Instalación

Para aplicar este esquema a tu base de datos:

```bash
# 1. Ejecuta la migración de esquema
psql -d your_database -f database/09-component-role-relationships.sql

# 2. Ejecuta los datos semilla
psql -d your_database -f database/10-seed-component-roles.sql
```

O en Supabase SQL Editor:
1. Copia y pega el contenido de `09-component-role-relationships.sql`
2. Ejecuta
3. Copia y pega el contenido de `10-seed-component-roles.sql`
4. Ejecuta

## 📝 Notas Importantes

1. **Unique Constraints**: Cada combinación de `component_id` + `profile_id` es única en las tablas de asignaciones.

2. **Soft Deletes**: Usar el campo `active` en lugar de eliminar registros permite mantener historial.

3. **Cascadas**: Las foreign keys tienen `ON DELETE CASCADE` para mantener integridad referencial.

4. **Índices**: Se crearon índices en las columnas más consultadas para mejorar rendimiento.

5. **Permisos NA**: Cuando un permiso es "NA", significa que el perfil no interactúa con ese componente.

## 🔐 Control de Acceso

Para implementar control de acceso en tu aplicación:

```typescript
// Ejemplo en TypeScript/Next.js
async function canUserAccessComponent(
  userId: string, 
  componentId: string, 
  requiredPermission: 'VER' | 'EDITAR' | 'CREAR' | 'ELIMINAR'
): Promise<boolean> {
  // Para usuarios internos
  const hasInternalAccess = await db.query(`
    SELECT EXISTS (
      SELECT 1
      FROM users u
      JOIN user_internal_profiles uip ON u.id = uip.user_id
      JOIN component_internal_assignments cia ON uip.internal_profile_id = cia.internal_profile_id
      JOIN permission_types pt ON cia.permission_type_id = pt.id
      WHERE u.id = $1
        AND cia.component_id = $2
        AND pt.code IN ($3, 'ADMIN')
        AND uip.active = true
        AND cia.active = true
    )
  `, [userId, componentId, requiredPermission]);

  return hasInternalAccess;
}
```

## 🎯 Casos de Uso

### Caso 1: Asignar un nuevo agente a un componente

```sql
-- 1. Primero asegurarse de que el agente tiene el perfil adecuado
INSERT INTO user_internal_profiles (user_id, internal_profile_id)
VALUES (
  'user-uuid',
  (SELECT id FROM internal_profiles WHERE name = 'TRAFFICKER')
);

-- 2. El componente ya debe tener la asignación de perfil
-- No se necesita hacer nada más, el agente automáticamente obtiene acceso
```

### Caso 2: Cambiar el perfil de un contacto de cliente

```sql
-- Desactivar perfil antiguo
UPDATE user_external_profiles
SET active = false
WHERE user_id = 'user-uuid'
  AND client_id = 'client-uuid';

-- Asignar nuevo perfil
INSERT INTO user_external_profiles (user_id, client_id, external_profile_id)
VALUES (
  'user-uuid',
  'client-uuid',
  (SELECT id FROM external_profiles WHERE name = 'ADMIN CONTACT')
);
```

### Caso 3: Ver qué componentes contratados puede ver un cliente

```sql
SELECT 
  sc.name,
  sc.category,
  pt.name as permission
FROM clients c
JOIN client_contracted_services ccs ON c.id = ccs.client_id
JOIN service_components sc ON ccs.component_id = sc.id
JOIN component_external_assignments cea ON sc.id = cea.component_id
JOIN external_profiles ep ON cea.external_profile_id = ep.id
JOIN permission_types pt ON cea.permission_type_id = pt.id
WHERE c.id = 'client-uuid'
  AND ep.name = 'OPERATIONAL CONTACT';
```

## 🔄 Próximos Pasos

1. **API Endpoints**: Crear endpoints REST/GraphQL para gestionar estas relaciones
2. **UI de Administración**: Interfaz para asignar perfiles a usuarios
3. **Dashboard de Componentes**: Vista de componentes filtrada por permisos del usuario
4. **Auditoría**: Registrar cambios en las asignaciones de perfiles
5. **Notificaciones**: Notificar a usuarios cuando se les asignan nuevos perfiles o componentes

## 📚 Referencias

- [Esquema Principal](./09-component-role-relationships.sql)
- [Datos Semilla](./10-seed-component-roles.sql)
- [Matriz de Componentes](../docs/component-matrix.png)
