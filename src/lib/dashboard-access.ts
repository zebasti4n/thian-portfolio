export interface DashboardAccessUser {
  role?: string | null
  internalRoles?: string[] | null
  externalRoles?: string[] | null
}

const ADMIN_ROLES = new Set(['administrador', 'admin', 'super_admin'])
const AGENT_ROLES = new Set(['agente', 'agent'])
const CLIENT_ROLES = new Set(['cliente', 'customer'])

function normalize(value?: string | null) {
  return (value || '').trim().toLowerCase()
}

function normalizeRoles(list?: string[] | null) {
  return new Set((list || []).map((role) => (role || '').trim().toUpperCase()).filter(Boolean))
}

export function getDashboardAccessFlags(user?: DashboardAccessUser | null) {
  const role = normalize(user?.role)
  const internalRoles = normalizeRoles(user?.internalRoles)
  const externalRoles = normalizeRoles(user?.externalRoles)

  const isAdmin = ADMIN_ROLES.has(role)
  const isAgent = AGENT_ROLES.has(role)
  const isClient = CLIENT_ROLES.has(role)
  const isPlanner = internalRoles.has('PLANNER') || externalRoles.has('PLANNER')
  const isTrafficker = internalRoles.has('TRAFFICKER') || externalRoles.has('TRAFFICKER')

  return {
    isAdmin,
    isAgent,
    isClient,
    isPlanner,
    isTrafficker,
    isPlannerOrTrafficker: isPlanner || isTrafficker,
    internalRoles,
    externalRoles,
  }
}
