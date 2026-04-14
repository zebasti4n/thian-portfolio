import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'
import { getUserFromRequest } from '@/lib/supabase/server'
import { filterClientVisibleComponents, isInternalOnlyComponentName } from '@/lib/server/internal-components'

function normalizeUseCasesByOrder(cases: any[]) {
  return (Array.isArray(cases) ? cases : [])
    .map((uc: any, index: number) => {
      if (typeof uc === 'string') {
        return { label: uc, order: index + 1 }
      }

      return {
        ...uc,
        label: uc?.label,
        order: Number.isFinite(Number(uc?.order)) ? Number(uc.order) : index + 1,
      }
    })
    .filter((uc: any) => String(uc?.label || '').trim())
    .sort((a: any, b: any) => a.order - b.order)
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await getUserFromRequest()
    const { searchParams } = new URL(req.url)
    const categoryQuery = searchParams.get('category')
    const subcategoryQuery = searchParams.get('subcategory')
    const companyIdParam = searchParams.get('companyId')

    let isClient = false
    let isAdmin = false
    let clientId = ''

    // 1. Identificar si el usuario actual es un cliente o admin
    if (authUser) {
      const { rows: dbUsers } = await pool.query(
        'SELECT user_type, client_id, company_id FROM users WHERE id = $1',
        [authUser.id]
      )
      if (dbUsers.length > 0) {
        const u = dbUsers[0]
        const role = (u.user_type || '').toLowerCase()
        if (['cliente', 'client', 'usuario', 'user', 'customer'].includes(role)) {
          isClient = true
          clientId = u.client_id

          // RESOLUCIÓN DE EMERGENCIA: Si es cliente pero no tiene client_id, buscarlo por company_id
          if (!clientId && u.company_id) {
            const { rows: cRows } = await pool.query(
              'SELECT id FROM clients WHERE company_id = $1 LIMIT 1',
              [u.company_id]
            )
            if (cRows.length > 0) {
              clientId = cRows[0].id
            }
          }
        } else if (['admin', 'administrador', 'super_admin', 'staff', 'agente', 'agent'].includes(role)) {
          isAdmin = true
        }
      }
    }

    // 2. Forzar modo cliente si un Admin selecciona una empresa para filtrar sus servicios
    if (companyIdParam) {
      isClient = true

      // Intentar encontrar el clientId con máxima prioridad por la relación directa (company_id en tabla clients)
      const { rows: directRows } = await pool.query(
        'SELECT id FROM clients WHERE company_id = $1 LIMIT 1',
        [companyIdParam]
      )

      if (directRows.length > 0) {
        clientId = directRows[0].id
      } else {
        // Fallback 1: Relación a través de la tabla users (puente histórico)
        const { rows: cRows } = await pool.query(
          `SELECT client_id FROM users WHERE company_id = $1 AND client_id IS NOT NULL LIMIT 1`,
          [companyIdParam]
        )
        if (cRows.length > 0) {
          clientId = cRows[0].client_id
        } else {
          // Fallback 2: Buscar en la tabla clients por nombre o por el ID de la empresa directamente
          const { rows: clRows } = await pool.query(
            `SELECT id FROM clients 
             WHERE TRIM(LOWER(name)) = (SELECT TRIM(LOWER(name)) FROM companies WHERE id = $1 LIMIT 1) 
             OR company_id = $1
             LIMIT 1`,
            [companyIdParam]
          )
          if (clRows.length > 0) clientId = clRows[0].id
        }
      }
    }

    // 2.3 Determinar si la empresa actual es ScaleHackerLab para mostrar categorías internas
    let isSHL = false
    try {
      if (companyIdParam) {
        const { rows: companyRows } = await pool.query('SELECT name FROM companies WHERE id = $1', [companyIdParam])
        if (companyRows.length > 0 && companyRows[0].name.toLowerCase().includes('scalehackerlab')) {
          isSHL = true
        }
      } else if (authUser) {
        const { rows: userCompanyRows } = await pool.query(`
          SELECT c.name 
          FROM users u 
          JOIN companies c ON u.company_id = c.id 
          WHERE u.id = $1`, [authUser.id])
        if (userCompanyRows.length > 0 && userCompanyRows[0].name.toLowerCase().includes('scalehackerlab')) {
          isSHL = true
        }
      }
    } catch (e) {
      console.error('Error checking SHL status:', e)
    }

    // 2.5 Validación de seguridad: Si al final no hay clientId para un modo cliente, devolvemos vacío para evitar 500
    // EXCEPCIÓN: Si es SHL, permitimos continuar sin clientId para mostrar categorías internas
    if (!isSHL && isClient && (!clientId || clientId === '' || clientId === 'null')) {
      console.warn('[ticket-reasons] isClient is true but no valid clientId found for company:', companyIdParam)
      return NextResponse.json({ reasons: [] }, { status: 200 })
    }

    let query = ''
    const params: any[] = []

    if (!categoryQuery && !subcategoryQuery) {
      // --- ESCENARIO SCALEHACKERLAB (Bypass total hardcoded) ---
      if (isSHL) {
        return NextResponse.json({
          reasons: [{ reason_id: 'shl_internal_dev', category: 'DEVELOPER' }]
        }, { status: 200 })
      }

      // Obtener categorías (nombres de componentes contratados)
      if (isClient) {
        query = `
          SELECT DISTINCT sc.name as category, sc.id as reason_id
          FROM client_contracted_services ccs
          JOIN service_components sc ON ccs.component_id = sc.id
          WHERE ccs.client_id = $1 AND sc.active = true
          ORDER BY sc.name
        `
        params.push(clientId)

        const { rows: rawComponentCategories } = await pool.query(query, params)
        const componentCategories = filterClientVisibleComponents(rawComponentCategories)
        const { rows: legacyCategories } = await pool.query(`
          SELECT DISTINCT ON (LOWER(r.category))
            r.id AS reason_id, r.category
          FROM ticket_reasons r
          WHERE r.active = true
          AND (
            EXISTS (
              SELECT 1 FROM client_contracted_services ccs
              JOIN service_components sc ON LOWER(sc.category) = LOWER(r.category)
              WHERE ccs.client_id = $1 AND ccs.component_id = sc.id
            )
            OR (LOWER(r.category) = 'developer' AND $2 = true)
          )
          ORDER BY LOWER(r.category)
        `, [clientId, isAdmin])

        const mergedRows = [...componentCategories]
        legacyCategories.forEach(legacy => {
          if (!mergedRows.some(c => c.category.toLowerCase() === legacy.category.toLowerCase())) {
            mergedRows.push(legacy)
          }
        })

        return NextResponse.json({ reasons: mergedRows }, { status: 200 })
      } else {
        query = `SELECT DISTINCT ON (LOWER(r.category)) r.id AS reason_id, r.category FROM ticket_reasons r WHERE r.active = true AND (LOWER(r.category) != 'developer' OR $1 = true) ORDER BY LOWER(r.category)`
        params.push(isAdmin)
      }
    } else if (categoryQuery && !subcategoryQuery) {
      // --- ESCENARIO SCALEHACKERLAB (Bypass total hardcoded) ---
      if (isSHL && categoryQuery.toUpperCase() === 'DEVELOPER') {
        return NextResponse.json({
          reasons: [
            { reason_id: 'shl_err', category: 'DEVELOPER', subcategory: 'Errores' },
            { reason_id: 'shl_req', category: 'DEVELOPER', subcategory: 'Nuevos requerimientos' }
          ]
        }, { status: 200 })
      }
      if (isClient) {
        const { rows: componentRows } = await pool.query(`
          SELECT sc.support_use_cases, sc.name, sc.id
          FROM client_contracted_services ccs
          JOIN service_components sc ON ccs.component_id = sc.id
          WHERE ccs.client_id = $1 
          AND LOWER(sc.name) = LOWER($2)
          AND sc.active = true
        `, [clientId, categoryQuery])

        const visibleComponentRows = filterClientVisibleComponents(componentRows)

        const subcategories: any[] = []
        if (visibleComponentRows.length > 0) {
          const comp = visibleComponentRows[0]
          if (comp.support_use_cases) {
            try {
              const cases = JSON.parse(comp.support_use_cases)
              if (Array.isArray(cases)) {
                normalizeUseCasesByOrder(cases).forEach((uc: any, idx: number) => {
                    const label = typeof uc === 'string' ? uc : uc.label
                  if (label) {
                    subcategories.push({
                      reason_id: `comp_uc_${comp.id}_${idx}`,
                      category: categoryQuery,
                      subcategory: label,
                      is_custom: true
                    })
                  }
                })
              }
            } catch (e) {
              comp.support_use_cases.split(',').forEach((label: string, idx: number) => {
                const trimmed = label.trim()
                if (trimmed) {
                  subcategories.push({
                    reason_id: `comp_uc_${comp.id}_${idx}`,
                    category: categoryQuery,
                    subcategory: trimmed,
                    is_custom: true
                  })
                }
              })
            }
          }
        }

        const { rows: legacySubcategories } = await pool.query(`
          SELECT DISTINCT ON (LOWER(r.subcategory))
            r.id AS reason_id, r.category, r.subcategory
          FROM ticket_reasons r
          WHERE r.active = true AND LOWER(r.category) = LOWER($1)
          ORDER BY LOWER(r.subcategory)
        `, [categoryQuery])

        legacySubcategories.forEach(legacy => {
          if (!subcategories.some(s => s.subcategory.toLowerCase() === legacy.subcategory.toLowerCase())) {
            subcategories.push(legacy)
          }
        })

        return NextResponse.json({ reasons: subcategories }, { status: 200 })
      } else {
        query = `SELECT DISTINCT ON (LOWER(r.subcategory)) r.id AS reason_id, r.category, r.subcategory FROM ticket_reasons r WHERE r.active = true AND LOWER(r.category) = LOWER($1) AND (LOWER(r.category) != 'developer' OR $2 = true) ORDER BY LOWER(r.subcategory)`
        params.push(categoryQuery, isAdmin)
      }
    } else {
      // --- ESCENARIO SCALEHACKERLAB (Bypass total hardcoded) ---
      if (isSHL && categoryQuery?.toUpperCase() === 'DEVELOPER') {
        const priorities = [
          { id: 4, name: 'BAJA', color: '#10b981', sla: 168 },
          { id: 3, name: 'MEDIA', color: '#3b82f6', sla: 72 },
          { id: 2, name: 'ALTA', color: '#f97316', sla: 24 },
          { id: 1, name: 'CRITICA', color: '#ef4444', sla: 4 }
        ]
        const reasons = priorities.map(p => ({
          reason_id: `shl_pri_${p.id}`,
          category: 'DEVELOPER',
          subcategory: subcategoryQuery,
          priority_id: p.id,
          priority_name: p.name,
          color: p.color,
          sla_hours: p.sla,
          description: `Prioridad ${p.name} interna`
        }))
        return NextResponse.json({ reasons }, { status: 200 })
      }

      query = `
        SELECT r.id AS reason_id, r.category, r.subcategory, p.id AS priority_id, p.name AS priority_name, p.color, p.sla_hours, p.description
        FROM ticket_reasons r
        LEFT JOIN ticket_reason_priorities rp ON rp.reason_id = r.id
        LEFT JOIN ticket_priorities p ON rp.priority_id = p.id
        WHERE r.active = true AND (rp.active = true OR rp.active IS NULL)
        AND LOWER(r.category) = LOWER($1) AND LOWER(r.subcategory) = LOWER($2)
        ORDER BY p.id ASC
      `
      params.push(categoryQuery, subcategoryQuery)
    }

    const { rows } = await pool.query(query, params)

    if (isClient && clientId && categoryQuery && subcategoryQuery) {
      const { rows: componentRows } = await pool.query(`
        SELECT sc.support_use_cases, sc.name, sc.id
        FROM client_contracted_services ccs
        JOIN service_components sc ON ccs.component_id = sc.id
        WHERE ccs.client_id = $1 
        AND LOWER(sc.name) = LOWER($2)
        AND sc.active = true
      `, [clientId, categoryQuery])

      const visibleComponentRows = filterClientVisibleComponents(componentRows)

      if (visibleComponentRows.length > 0) {
        const comp = visibleComponentRows[0]
        if (comp.support_use_cases) {
          try {
            const cases = JSON.parse(comp.support_use_cases)
            if (Array.isArray(cases)) {
              const orderedCases = normalizeUseCasesByOrder(cases)
              const match = orderedCases.find((uc: any) => LOWER_TRIM(typeof uc === 'string' ? uc : uc.label) === LOWER_TRIM(subcategoryQuery))
              if (match) {
                const priorities = match.priorities || ['MEDIA']
                const pMap: any = { 'CRITICA': 1, 'ALTA': 2, 'MEDIA': 3, 'BAJA': 4 }
                const pColorMap: any = { 1: '#ef4444', 2: '#f97316', 3: '#3b82f6', 4: '#10b981' }
                const displayOrder = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA']

                rows.length = 0
                const sortedPriorities = priorities
                  .filter((p: string) => displayOrder.includes(p.toUpperCase()))
                  .sort((a: string, b: string) => displayOrder.indexOf(a.toUpperCase()) - displayOrder.indexOf(b.toUpperCase()))

                sortedPriorities.forEach((pName: string) => {
                  const pId = pMap[pName.toUpperCase()] || 3
                  rows.push({
                    reason_id: `comp_uc_${comp.id}_${subcategoryQuery}_${pId}`,
                    category: categoryQuery,
                    subcategory: subcategoryQuery,
                    priority_id: pId,
                    priority_name: pName.toUpperCase(),
                    color: pColorMap[pId] || '#3b82f6',
                    sla_hours: pId === 1 ? 4 : pId === 2 ? 24 : pId === 3 ? 72 : 168,
                    description: `Prioridad ${pName} para ${subcategoryQuery}`
                  })
                })
              }
            }
          } catch (e) {
            console.error('Error parsing use case priorities:', e)
          }
        }
      }
    }

    if (isClient && isInternalOnlyComponentName(categoryQuery)) {
      return NextResponse.json({ reasons: [] }, { status: 200 })
    }

    return NextResponse.json({ reasons: rows }, { status: 200 })
  } catch (error: any) {
    console.error('Error en ticket-reasons:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

function LOWER_TRIM(s: string) {
  return (s || '').toLowerCase().trim()
}
