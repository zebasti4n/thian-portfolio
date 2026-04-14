# Sistema de Visualización de Perfiles de Usuario

## 📋 Resumen

Sistema completo para que cualquier usuario (agente o cliente) pueda visualizar su información personal, empresa/cliente asociado y todos los roles y perfiles asignados.

## 🗂️ Archivos Creados

### 1. **API Endpoint**
- `src/app/api/user/profile/route.ts`
  - Endpoint: `GET /api/user/profile`
  - Devuelve información completa del usuario con todos sus perfiles

### 2. **Componentes React**
- `src/components/UserProfileCard.tsx` - Card completo con toda la información
- `src/components/UserRolesBadge.tsx` - Badge dropdown para navbar
- `src/hooks/useUserProfile.ts` - Hook personalizado para acceder al perfil

### 3. **Páginas**
- `src/app/[locale]/profile/page.tsx` - Página dedicada de perfil

## 🚀 Uso

### Opción 1: Página de Perfil Completa

Navega a `/profile` para ver toda la información del usuario.

```tsx
// La página ya está creada en src/app/[locale]/profile/page.tsx
// Accede a: http://localhost:3000/profile
```

### Opción 2: Componente en cualquier parte

```tsx
import { UserProfileCard } from '@/components/UserProfileCard';

export default function MyPage() {
  return (
    <div>
      <h1>Mi Información</h1>
      <UserProfileCard />
    </div>
  );
}
```

### Opción 3: Badge en el Navbar

```tsx
import { UserRolesBadge } from '@/components/UserRolesBadge';

export default function Navbar() {
  return (
    <nav>
      {/* Otros elementos del navbar */}
      <UserRolesBadge />
    </nav>
  );
}
```

### Opción 4: Hook personalizado

```tsx
'use client';

import { useUserProfile } from '@/hooks/useUserProfile';

export default function MyComponent() {
  const { 
    profile, 
    loading, 
    hasInternalProfile,
    isAgent 
  } = useUserProfile();

  if (loading) return <div>Cargando...</div>;

  // Verificar si el usuario tiene un perfil específico
  if (hasInternalProfile('TRAFFICKER')) {
    return <div>Eres un Trafficker!</div>;
  }

  // Verificar si es agente
  if (isAgent()) {
    return <div>Eres un agente interno</div>;
  }

  return (
    <div>
      <h1>Hola, {profile?.user.name}</h1>
      <p>Tienes {profile?.totalProfiles} perfiles asignados</p>
    </div>
  );
}
```

## 📊 Estructura de Datos

### Respuesta del API (`/api/user/profile`)

```typescript
{
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    userType: 'agent' | 'customer' | string;
    isActive: boolean;
    createdAt: string;
  };
  company: {
    id: string;
    name: string;
    code: string;
  } | null;
  client: {
    id: string;
    name: string;
  } | null;
  internalProfiles: Array<{
    id: string;
    name: string; // e.g., 'TRAFFICKER', 'CEO', 'PLANNER'
    description: string | null;
  }>;
  externalProfiles: Array<{
    id: string;
    name: string; // e.g., 'STRATEGY CONTACT', 'OPERATIONAL CONTACT'
    description: string | null;
  }>;
  systemRoles: Array<{
    id: string;
    name: string; // e.g., 'admin', 'user'
    description: string | null;
  }>;
  totalProfiles: number;
}
```

## 🎨 Características del UserProfileCard

### Información mostrada:

1. **Datos Básicos del Usuario**
   - Nombre completo
   - Email
   - Teléfono (si existe)
   - Tipo de usuario (Badge)
   - Fecha de registro

2. **Información Organizacional**
   - Empresa (para agentes)
   - Cliente (para usuarios de tipo customer)

3. **Perfiles Internos** (para agentes)
   - Lista de todos los perfiles internos asignados
   - Ejemplos: CEO, PLANNER, TRAFFICKER, CONTENT DIRECTOR, etc.
   - Con descripción si está disponible

4. **Perfiles Externos** (para clientes)
   - Lista de todos los perfiles de cliente asignados
   - Ejemplos: STRATEGY CONTACT, OPERATIONAL CONTACT
   - Con descripción si está disponible

5. **Roles del Sistema**
   - Roles tradicionales de la tabla `roles`
   - Ejemplos: admin, user, etc.

6. **Estadísticas**
   - Cards con contador de cada tipo de perfil

## 🔍 Funciones Helper del Hook

```typescript
const {
  profile,           // Objeto completo del perfil
  loading,           // Estado de carga
  error,             // Error si existe
  refetch,           // Función para recargar el perfil
  
  // Funciones helper
  hasInternalProfile('TRAFFICKER'),      // boolean
  hasExternalProfile('STRATEGY CONTACT'), // boolean
  hasSystemRole('admin'),                 // boolean
  isAgent(),                              // boolean
  isCustomer(),                           // boolean
} = useUserProfile();
```

## 💡 Ejemplos de Uso Avanzados

### Ejemplo 1: Mostrar contenido solo para ciertos perfiles

```tsx
'use client';

import { useUserProfile } from '@/hooks/useUserProfile';

export default function TraffickerDashboard() {
  const { hasInternalProfile, loading } = useUserProfile();

  if (loading) return <div>Cargando...</div>;

  if (!hasInternalProfile('TRAFFICKER')) {
    return (
      <div>
        <h1>Acceso Denegado</h1>
        <p>Esta página es solo para Traffickers</p>
      </div>
    );
  }

  return (
    <div>
      <h1>Dashboard de Trafficker</h1>
      {/* Contenido específico para traffickers */}
    </div>
  );
}
```

### Ejemplo 2: Mostrar información diferente según el tipo de usuario

```tsx
'use client';

import { useUserProfile } from '@/hooks/useUserProfile';

export default function Dashboard() {
  const { profile, isAgent, isCustomer } = useUserProfile();

  return (
    <div>
      <h1>Dashboard</h1>
      
      {isAgent() && (
        <div>
          <h2>Panel de Agente</h2>
          <p>Perfiles: {profile?.internalProfiles.map(p => p.name).join(', ')}</p>
        </div>
      )}
      
      {isCustomer() && (
        <div>
          <h2>Panel de Cliente</h2>
          <p>Cliente: {profile?.client?.name}</p>
          <p>Acceso como: {profile?.externalProfiles.map(p => p.name).join(', ')}</p>
        </div>
      )}
    </div>
  );
}
```

### Ejemplo 3: Agregar el badge al navbar

```tsx
// src/components/Navbar.tsx o similar
import { UserRolesBadge } from '@/components/UserRolesBadge';

export function Navbar() {
  return (
    <nav className="border-b">
      <div className="container mx-auto flex items-center justify-between p-4">
        <div className="flex items-center gap-4">
          <Logo />
          <NavLinks />
        </div>
        
        <div className="flex items-center gap-4">
          {/* Otros elementos */}
          <UserRolesBadge />
        </div>
      </div>
    </nav>
  );
}
```

## 🎯 Rutas

- `/profile` - Página de perfil completo del usuario
- `/api/user/profile` - API endpoint para obtener datos del perfil

## 🔐 Seguridad

- ✅ El endpoint verifica la autenticación del usuario
- ✅ Solo devuelve información del usuario autenticado actual
- ✅ No expone información de otros usuarios

## 🎨 Personalización

### Cambiar colores de los badges

Edita `UserProfileCard.tsx`:

```tsx
// Para Internal Profiles
<Badge variant="secondary" className="px-3 py-1 bg-blue-100 text-blue-800">
  {prof.name}
</Badge>

// Para External Profiles
<Badge variant="outline" className="px-3 py-1 border-purple-500 text-purple-700">
  {prof.name}
</Badge>
```

### Agregar más información

Modifica el API endpoint en `src/app/api/user/profile/route.ts` para incluir más campos.

## 📱 Responsive

- ✅ Mobile-first design
- ✅ Grid adaptativo (1 columna en móvil, 2 en tablet+)
- ✅ Badges que se ajustan automáticamente

## ⚡ Performance

- ✅ Datos cacheados en el cliente
- ✅ Solo una petición al montar el componente
- ✅ Función `refetch()` disponible para actualizaciones manuales

## 🔄 Refrescar datos

```tsx
const { profile, refetch } = useUserProfile();

// Después de actualizar perfiles
await refetch();
```

## ✅ Checklist de Implementación

- [x] API endpoint creado (`/api/user/profile`)
- [x] Componente UserProfileCard creado
- [x] Componente UserRolesBadge creado
- [x] Hook useUserProfile creado
- [x] Página de perfil creada (`/profile`)
- [ ] Agregar UserRolesBadge al navbar
- [ ] (Opcional) Agregar link a /profile en el menú
- [ ] (Opcional) Agregar icono de perfil en el sidebar

---

**Nota**: Recuerda que para que los perfiles se muestren, primero debes asignarlos a los usuarios usando las funciones del sistema de component-roles o a través de la base de datos directamente.
