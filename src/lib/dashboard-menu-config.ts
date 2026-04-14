export type DashboardMenuPermissionCode = 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'
export type DashboardMenuRoleType = 'internal' | 'external'

export interface DashboardMenuDefinition {
  key: string
  label: string
  href: string
  menuPathLabel: string
  group: 'general' | 'modules' | 'admin'
  roleTargets: Array<'agente' | 'cliente'>
  required?: boolean
  parentKey?: string
}

export const DASHBOARD_MENU_DEFINITIONS: DashboardMenuDefinition[] = [
  { key: 'home', label: 'Inicio', href: '/dashboard', menuPathLabel: 'Inicio', group: 'general', roleTargets: ['agente', 'cliente'], required: true },
  { key: 'support', label: 'Soporte', href: '/dashboard/support', menuPathLabel: 'Soporte', group: 'general', roleTargets: ['agente', 'cliente'] },
  { key: 'agenda', label: 'Agenda', href: '/dashboard/agenda', menuPathLabel: 'Agenda', group: 'general', roleTargets: ['agente', 'cliente'] },
  { key: 'documentation', label: 'Documentos', href: '/dashboard/documentation', menuPathLabel: 'Documentos', group: 'general', roleTargets: ['agente', 'cliente'] },
  { key: 'services_contracted', label: 'Servicios contratados', href: '/dashboard/clients/services', menuPathLabel: 'Servicios > Contratados', group: 'general', roleTargets: ['cliente'] },
  { key: 'module_ai', label: 'Asistente IA', href: '/dashboard/chatbot', menuPathLabel: 'Asistente IA', group: 'modules', roleTargets: ['agente', 'cliente'] },
  { key: 'module_analytics', label: 'Analitica', href: '/dashboard/analytics', menuPathLabel: 'Analitica', group: 'modules', roleTargets: ['agente', 'cliente'] },
  { key: 'module_kpis', label: 'KPIs', href: '/dashboard/kpis', menuPathLabel: 'KPIs', group: 'modules', roleTargets: ['agente', 'cliente'] },
  { key: 'module_sales', label: 'Sales Center', href: '/dashboard/sales', menuPathLabel: 'Sales Center', group: 'modules', roleTargets: ['agente', 'cliente'] },
  { key: 'module_admin', label: 'Administracion', href: '/dashboard/admin', menuPathLabel: 'Administracion', group: 'admin', roleTargets: ['agente'] },
  { key: 'client_mgmt', label: 'Clientes', href: '/dashboard/clients', menuPathLabel: 'Administracion > Clientes', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'user_mgmt', label: 'Usuarios', href: '/dashboard/admin', menuPathLabel: 'Administracion > Usuarios', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'role_mgmt', label: 'Roles', href: '/dashboard/admin/roles', menuPathLabel: 'Administracion > Roles', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'documentation_admin', label: 'Documentos', href: '/dashboard/admin/documentation', menuPathLabel: 'Administracion > Documentos', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'configuration_mgmt', label: 'Configuracion', href: '/dashboard/admin/configuration', menuPathLabel: 'Administracion > Configuracion', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'chatbot_knowledge_admin', label: 'Agente', href: '/dashboard/admin/chatbot-knowledge', menuPathLabel: 'Administracion > Agente', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'agenda_admin', label: 'Agenda', href: '/dashboard/agenda/admin/config', menuPathLabel: 'Administracion > Agenda', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'kpi_config', label: 'KPiS', href: '/dashboard/kpis/admin-config', menuPathLabel: 'Administracion > KPiS', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
  { key: 'catalog_mgmt', label: 'Componentes', href: '/dashboard/clients/catalog', menuPathLabel: 'Administracion > Componentes', group: 'admin', roleTargets: ['agente'], parentKey: 'module_admin' },
]

export function getDashboardMenuDefinitionMap() {
  return Object.fromEntries(DASHBOARD_MENU_DEFINITIONS.map((item) => [item.key, item]))
}
