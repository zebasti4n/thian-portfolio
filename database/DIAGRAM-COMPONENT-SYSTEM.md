# Diagrama de Relaciones del Sistema

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        SISTEMA DE COMPONENTES Y PERFILES                     │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────┐
│   USUARIOS INTERNOS  │
│     (Agentes)        │
└──────────┬───────────┘
           │
           │ tiene
           ▼
┌──────────────────────┐      ┌─────────────────────┐
│ user_internal_       │──────│ internal_profiles   │
│ profiles             │      │ ───────────────────  │
│ ────────────────────  │      │ • CEO               │
│ • user_id            │      │ • PLANNER           │
│ • internal_profile_id│      │ • TRAFFICKER        │
│ • active             │      │ • CONTENT DIRECTOR  │
└──────────┬───────────┘      │ • SEO SPECIALIST    │
           │                  │ • IA SPECIALIST     │
           │                  │ • etc...            │
           │                  └──────────┬──────────┘
           │                             │
           │                             │ puede trabajar con
           │                             ▼
           │                  ┌─────────────────────────────┐
           └─────────────────▶│ component_internal_         │
            accede a          │ assignments                 │
            componente        │ ───────────────────────────  │
            si tiene perfil   │ • component_id              │
                             │ • internal_profile_id       │
                             │ • permission_type_id        │
                             └────────────┬────────────────┘
                                          │
                                          │ relaciona
                                          ▼
                             ┌─────────────────────────────┐
                             │ service_components          │
                             │ ───────────────────────────  │
                             │ • id                        │
                             │ • name                      │
                             │ • category                  │
                             │ • subcategory               │
                             │ • function_area             │
                             └────────────┬────────────────┘
                                          │
                                          │ es contratado por
                                          ▼
                             ┌─────────────────────────────┐
                             │ client_contracted_services  │
                             │ ───────────────────────────  │
                             │ • client_id                 │
                             │ • component_id              │
                             │ • quantity                  │
                             │ • details                   │
                             └────────────┬────────────────┘
                                          │
                                          │ pertenece a
                                          ▼
                             ┌─────────────────────────────┐
                             │ clients                     │
                             │ ───────────────────────────  │
                             │ • id                        │
                             │ • name                      │
                             │ • plan_type_id              │
                             └────────────┬────────────────┘
                                          │
                                          │ tiene contactos
                                          ▼
                             ┌─────────────────────────────┐
                             │ users (externos)            │
                             │ ───────────────────────────  │
                             │ • id                        │
                             │ • name                      │
                             │ • email                     │
                             │ • user_type = 'customer'    │
                             └────────────┬────────────────┘
                                          │
                                          │ tiene perfil externo
                                          ▼
                             ┌─────────────────────────────┐
                             │ user_external_profiles      │
                             │ ───────────────────────────  │
                             │ • user_id                   │
                             │ • client_id                 │
                             │ • external_profile_id       │
                             └────────────┬────────────────┘
                                          │
                                          │ referencia
                                          ▼
                             ┌─────────────────────────────┐
                             │ external_profiles           │
                             │ ───────────────────────────  │
                             │ • STRATEGY CONTACT          │
                             │ • OPERATIONAL CONTACT       │
                             │ • ADMIN CONTACT             │
                             └────────────┬────────────────┘
                                          │
                                          │ puede acceder a componentes
                                          ▼
                             ┌─────────────────────────────┐
                             │ component_external_         │
                             │ assignments                 │
                             │ ───────────────────────────  │
                             │ • component_id              │
                             │ • external_profile_id       │
                             │ • permission_type_id        │
                             └─────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                             PERMISOS                                         │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ permission_types                                                     │   │
│  │ ────────────────────────────────────────────────────────────────────  │   │
│  │ • VER       → Solo visualizar                                       │   │
│  │ • EDITAR    → Modificar                                             │   │
│  │ • CREAR     → Crear nuevo                                           │   │
│  │ • ELIMINAR  → Borrar                                                │   │
│  │ • ADMIN     → Control total                                         │   │
│  │ • NA        → No aplica                                             │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Flujo de Acceso - Usuario Interno

```
1. Usuario Interno autenticado
        ↓
2. Obtener perfiles del usuario desde user_internal_profiles
        ↓
3. Para cada perfil, obtener componentes permitidos desde component_internal_assignments
        ↓
4. Filtrar por permisos (VER, EDITAR, etc.)
        ↓
5. Mostrar componentes disponibles con sus permisos
```

## Flujo de Acceso - Usuario Externo (Cliente)

```
1. Usuario Cliente autenticado
        ↓
2. Identificar el cliente del usuario
        ↓
3. Obtener componentes contratados desde client_contracted_services
        ↓
4. Obtener perfiles externos del usuario desde user_external_profiles
        ↓
5. Para cada componente contratado, verificar si el perfil del usuario tiene acceso
   (component_external_assignments)
        ↓
6. Filtrar por permisos
        ↓
7. Mostrar solo componentes contratados a los que el usuario tiene acceso
```

## Ejemplo Práctico

### Caso: Agente María (Trafficker)

```sql
-- María es asignada como TRAFFICKER
INSERT INTO user_internal_profiles (user_id, internal_profile_id)
VALUES (
  'maria-uuid',
  (SELECT id FROM internal_profiles WHERE name = 'TRAFFICKER')
);

-- Automáticamente obtiene acceso a:
-- ✓ COMITE TRAFICO
-- ✓ SEO - PLAN BASICO
-- ✓ SEO - PLAN ESTANDARD
-- ✓ GOOGLE ADS (todos)
-- ✓ FACEBOOK ADS
-- ✓ LINKEDIN ADS
-- ✓ EMAIL MARKETING
-- ✓ WHATSAPP MARKETING
-- ... y más
```

### Caso: Cliente Juan (Strategy Contact) de ABC Corp

```sql
-- ABC Corp tiene contratado "COMITE INICIAL"
INSERT INTO client_contracted_services (client_id, component_id)
VALUES (
  'abc-corp-uuid',
  (SELECT id FROM service_components WHERE name = 'COMITE INICIAL')
);

-- Juan es asignado como STRATEGY CONTACT
INSERT INTO user_external_profiles (user_id, client_id, external_profile_id)
VALUES (
  'juan-uuid',
  'abc-corp-uuid',
  (SELECT id FROM external_profiles WHERE name = 'STRATEGY CONTACT')
);

-- Juan puede VER:
-- ✓ COMITE INICIAL (porque está contratado y su perfil tiene acceso)
-- ✓ Cualquier otro componente estratégico que ABC Corp tenga contratado
```

## Matriz de Componentes x Perfiles Internos

| Componente | CEO | PLANNER | TRAFFICKER | CONTENT DIR. | PLATFORM SPEC. |
|------------|-----|---------|------------|--------------|----------------|
| COMITE INICIAL | ✓ | | | | |
| COMITE PLAN MARCA | | ✓ | | | |
| COMITE TRAFICO | | | ✓ | | |
| COMITE CREACION | | | | ✓ | |
| COMITE WEB MASTER | | | | | ✓ |
| CONTENIDO BRAND | | | | ✓ | |
| SEO BASICO | | | ✓ | | |
| GOOGLE ADS | | | ✓ | | |
| SOCIAL ADS | | | ✓ | | |
| SITIO WEB | | | | | ✓ |
| EMAIL MARKETING | | | ✓ | | |

## Matriz de Componentes x Perfiles Externos

| Componente | STRATEGY | OPERATIONAL | ADMIN |
|------------|----------|-------------|-------|
| COMITES | VER | - | VER |
| CONTENIDO | - | VER | VER |
| ADS | - | VER | VER |
| REPORTES | VER | - | VER |
| WEB | - | VER | VER |
