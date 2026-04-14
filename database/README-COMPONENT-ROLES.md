# 🎯 Sistema de Relaciones Componentes-Perfiles-Roles

## 📦 Resumen del Sistema

He creado un sistema completo de gestión de relaciones entre componentes contratados, perfiles de usuario (internos y externos) y permisos. Este sistema permite:

1. **Asignar perfiles internos** (CEO, Planner, Trafficker, etc.) a agentes
2. **Asignar perfiles externos** (Strategy Contact, Operational Contact) a contactos de clientes
3. **Definir qué componentes** puede manejar cada perfil interno
4. **Definir qué componentes** puede ver cada perfil externo
5. **Gestionar permisos** específicos (Ver, Editar, Crear, Eliminar, etc.)

## 📁 Archivos Creados

### 1. Base de Datos (SQL)

| Archivo | Descripción |
|---------|-------------|
| `database/09-component-role-relationships.sql` | **Schema principal**: Define las 7 tablas del sistema de relaciones |
| `database/10-seed-component-roles.sql` | **Datos iniciales**: Inserta todos los perfiles, permisos y asignaciones basados en la matriz |
| `database/11-component-role-functions.sql` | **Funciones RPC**: 9 funciones PostgreSQL para consultas eficientes |

### 2. Documentación

| Archivo | Descripción |
|---------|-------------|
| `database/COMPONENT-ROLE-SYSTEM.md` | **Documentación completa**: Estructura, queries, casos de uso |
| `database/DIAGRAM-COMPONENT-SYSTEM.md` | **Diagramas visuales**: Flujos, matrices, ejemplos prácticos |

### 3. Código TypeScript

| Archivo | Descripción |
|---------|-------------|
| `src/lib/component-roles.ts` | **Librería de utilidades**: Funciones TypeScript para usar el sistema en la aplicación |

## 🗂️ Estructura de Tablas Creadas

```
1. internal_profiles          → Perfiles internos (CEO, PLANNER, etc.)
2. external_profiles          → Perfiles externos (STRATEGY CONTACT, etc.)
3. permission_types           → Tipos de permisos (VER, EDITAR, etc.)
4. component_internal_assignments  → Relaciona componentes con perfiles internos
5. component_external_assignments  → Relaciona componentes con perfiles externos
6. user_internal_profiles     → Asigna perfiles internos a usuarios
7. user_external_profiles     → Asigna perfiles externos a usuarios
```

## 🚀 Pasos para Implementar

### Paso 1: Ejecutar Migraciones en la Base de Datos

```bash
# Opción A: Si tienes psql instalado
cd database
psql -h your-db-host -U your-user -d your-database -f 09-component-role-relationships.sql
psql -h your-db-host -U your-user -d your-database -f 10-seed-component-roles.sql
psql -h your-db-host -U your-user -d your-database -f 11-component-role-functions.sql
```

**Opción B: Usar Supabase SQL Editor (RECOMENDADO)**

1. Abre Supabase Dashboard
2. Ve a "SQL Editor"
3. Ejecuta en este orden:
   - `09-component-role-relationships.sql`
   - `10-seed-component-roles.sql`
   - `11-component-role-functions.sql`

### Paso 2: Verificar la Instalación

Ejecuta este query en Supabase SQL Editor:

```sql
-- Verificar que todo se creó correctamente
SELECT 
  (SELECT COUNT(*) FROM internal_profiles) as internal_profiles_count,
  (SELECT COUNT(*) FROM external_profiles) as external_profiles_count,
  (SELECT COUNT(*) FROM permission_types) as permission_types_count,
  (SELECT COUNT(*) FROM component_internal_assignments) as internal_assignments_count,
  (SELECT COUNT(*) FROM component_external_assignments) as external_assignments_count;
```

**Resultado esperado:**
- internal_profiles_count: 9
- external_profiles_count: 3
- permission_types_count: 6
- internal_assignments_count: 100+ (depende de cuántos componentes tienes)
- external_assignments_count: 100+ (depende de cuántos componentes tienes)

### Paso 3: Usar las Funciones en tu Aplicación

#### Ejemplo 1: Obtener componentes accesibles para un usuario interno

```typescript
import { getAccessibleComponentsForInternalUser } from '@/lib/component-roles';

// En tu componente o API route
const components = await getAccessibleComponentsForInternalUser(userId);

console.log(components);
// [
//   {
//     id: 'uuid',
//     name: 'COMITE INICIAL',
//     category: 'AGENDA',
//     permission: { code: 'EDITAR', name: 'Editar' }
//   },
//   ...
// ]
```

#### Ejemplo 2: Verificar permisos antes de una acción

```typescript
import { checkInternalUserPermission } from '@/lib/component-roles';

// Antes de permitir editar un componente
const canEdit = await checkInternalUserPermission(
  userId,
  componentId,
  'EDITAR'
);

if (!canEdit) {
  return res.status(403).json({ error: 'No tienes permiso' });
}
```

#### Ejemplo 3: Asignar un perfil a un usuario

```typescript
import { assignInternalProfileToUser } from '@/lib/component-roles';

// Hacer a un usuario Trafficker
const result = await assignInternalProfileToUser(userId, 'TRAFFICKER');

if (result.success) {
  console.log('Perfil asignado correctamente');
} else {
  console.error('Error:', result.error);
}
```

#### Ejemplo 4: Ver agentes asignados a un componente

```typescript
import { getAgentsForComponent } from '@/lib/component-roles';

const agents = await getAgentsForComponent(componentId);

console.log(agents);
// [
//   {
//     userId: 'uuid',
//     userName: 'Juan Pérez',
//     userEmail: 'juan@agency.com',
//     profileName: 'TRAFFICKER',
//     permission: 'Editar'
//   },
//   ...
// ]
```

## 🔐 Casos de Uso Principales

### Caso 1: Dashboard de Componentes para Agentes

```typescript
// pages/dashboard/components.tsx
export default async function ComponentsPage() {
  const session = await getSession();
  const userId = session.user.id;
  
  // Obtener solo los componentes que este agente puede manejar
  const components = await getAccessibleComponentsForInternalUser(userId);
  
  return (
    <div>
      <h1>Mis Componentes</h1>
      {components.map(component => (
        <ComponentCard
          key={component.id}
          component={component}
          canEdit={component.permission.code === 'EDITAR'}
        />
      ))}
    </div>
  );
}
```

### Caso 2: Portal de Cliente con Componentes Contratados

```typescript
// pages/client-portal/[clientId]/components.tsx
export default async function ClientComponentsPage({ params }) {
  const session = await getSession();
  const userId = session.user.id;
  const clientId = params.clientId;
  
  // Obtener solo los componentes contratados que este contacto puede ver
  const components = await getAccessibleComponentsForExternalUser(
    userId,
    clientId
  );
  
  return (
    <div>
      <h1>Componentes Contratados</h1>
      {components.map(component => (
        <ContractedComponentCard
          key={component.id}
          component={component}
          quantity={component.quantity}
        />
      ))}
    </div>
  );
}
```

### Caso 3: Vista de Cliente con Agentes Asignados

```typescript
// pages/clients/[id]/team.tsx
export default async function ClientTeamPage({ params }) {
  const clientId = params.id;
  
  // Obtener todos los componentes del cliente con sus agentes
  const componentsWithAgents = await getClientComponentsWithAgents(clientId);
  
  return (
    <div>
      <h1>Equipo Asignado</h1>
      {componentsWithAgents.map(item => (
        <div key={item.componentId}>
          <h3>{item.componentName}</h3>
          <p className="text-sm text-gray-500">
            {item.category} → {item.subcategory}
          </p>
          <div className="mt-2">
            {item.agents.map(agent => (
              <AgentBadge
                key={agent.userId}
                name={agent.userName}
                role={agent.profileName}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

## 📊 Queries Útiles para Administración

### Ver todos los perfiles y cuántos componentes manejan

```sql
SELECT 
  ip.name as profile,
  COUNT(cia.id) as component_count
FROM internal_profiles ip
LEFT JOIN component_internal_assignments cia ON ip.id = cia.internal_profile_id
WHERE cia.active = true
GROUP BY ip.name
ORDER BY component_count DESC;
```

### Ver usuarios sin perfiles asignados

```sql
SELECT 
  u.id,
  u.name,
  u.email,
  u.user_type
FROM users u
LEFT JOIN user_internal_profiles uip ON u.id = uip.user_id AND uip.active = true
WHERE u.user_type = 'agent'
  AND u.is_active = true
  AND uip.id IS NULL;
```

### Ver componentes sin asignaciones internas

```sql
SELECT 
  sc.id,
  sc.name,
  sc.category,
  sc.subcategory
FROM service_components sc
LEFT JOIN component_internal_assignments cia ON sc.id = cia.component_id AND cia.active = true
WHERE sc.active = true
  AND cia.id IS NULL;
```

## ⚠️ Notas Importantes

1. **Soft Deletes**: El sistema usa `active = true/false` en lugar de eliminar registros. Esto permite mantener historial.

2. **Unique Constraints**: No puedes asignar el mismo perfil dos veces a un usuario, ni el mismo componente-perfil dos veces.

3. **Cascadas**: Si eliminas un componente o perfil, las asignaciones se eliminan automáticamente (`ON DELETE CASCADE`).

4. **Permisos Jerárquicos**: 
   - `ADMIN` implica todos los permisos
   - `EDITAR` generalmente implica `VER`
   - Implementa esta lógica en tu aplicación según necesites

5. **Performance**: Todas las consultas frecuentes tienen índices. Las RPC functions son más eficientes que hacer múltiples queries pequeñas.

## 🔄 Próximos Pasos Sugeridos

1. **Crear API Routes** para gestión de perfiles:
   - `POST /api/profiles/assign` - Asignar perfil a usuario
   - `DELETE /api/profiles/remove` - Remover perfil de usuario
   - `GET /api/profiles/user/:id` - Ver perfiles de un usuario

2. **Crear UI de Administración**:
   - Panel para asignar perfiles a usuarios
   - Vista de componentes con agentes asignados
   - Dashboard de permisos

3. **Implementar Middleware de Autorización**:
   ```typescript
   // middleware/checkComponentAccess.ts
   export async function checkComponentAccess(
     userId: string,
     componentId: string,
     requiredPermission: string
   ) {
     const hasAccess = await checkInternalUserPermission(
       userId,
       componentId,
       requiredPermission
     );
     
     if (!hasAccess) {
       throw new Error('Access denied');
     }
   }
   ```

4. **Auditoría**:
   - Crear tabla de historial de cambios de perfiles
   - Registrar cuándo se asignan/remueven perfiles

5. **Notificaciones**:
   - Notificar a usuarios cuando se les asigna un nuevo perfil
   - Notificar a clientes cuando cambian sus componentes contratados

## 📚 Recursos de Referencia

- [Documentación Completa](./COMPONENT-ROLE-SYSTEM.md)
- [Diagramas del Sistema](./DIAGRAM-COMPONENT-SYSTEM.md)
- [Schema SQL](./09-component-role-relationships.sql)
- [Seed Data](./10-seed-component-roles.sql)
- [Funciones RPC](./11-component-role-functions.sql)
- [Librería TypeScript](../src/lib/component-roles.ts)

## 💡 Ejemplo Completo de Uso

```typescript
// Ejemplo completo: Verificar acceso y mostrar componentes
import {
  getAccessibleComponentsForInternalUser,
  checkInternalUserPermission,
  getAgentsForComponent
} from '@/lib/component-roles';

// 1. Obtener componentes del usuario
const components = await getAccessibleComponentsForInternalUser(userId);

// 2. Verificar permiso específico
if (components.length > 0) {
  const firstComponent = components[0];
  const canEdit = await checkInternalUserPermission(
    userId,
    firstComponent.id,
    'EDITAR'
  );
  
  console.log(`¿Puede editar ${firstComponent.name}?`, canEdit);
}

// 3. Ver quién más trabaja en este componente
const agents = await getAgentsForComponent(firstComponent.id);
console.log('Otros agentes:', agents);
```

---

## ✅ Checklist de Implementación

- [ ] Ejecutar `09-component-role-relationships.sql` en Supabase
- [ ] Ejecutar `10-seed-component-roles.sql` en Supabase
- [ ] Ejecutar `11-component-role-functions.sql` en Supabase
- [ ] Verificar que las tablas se crearon correctamente
- [ ] Verificar que los datos se insertaron (debería haber 9 internal_profiles, 3 external_profiles, 6 permission_types)
- [ ] Asignar perfiles internos a usuarios agentes existentes
- [ ] Asignar perfiles externos a contactos de clientes existentes
- [ ] Probar las funciones de TypeScript en un componente de prueba
- [ ] Crear API routes para gestión de perfiles (opcional)
- [ ] Crear UI de administración de perfiles (opcional)
- [ ] Implementar middleware de autorización (opcional)

---

**¿Necesitas ayuda con algún paso específico?** No dudes en preguntar! 🚀
