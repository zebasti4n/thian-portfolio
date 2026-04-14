import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';
import { getClientComponentsWithAgents } from '@/lib/component-roles';

// GET /api/clients/[id]/components-team
// Get all contracted components for a client with their assigned agents
export async function GET(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const clientId = params.id;

        if (!clientId) {
            return NextResponse.json(
                { error: 'Client ID is required' },
                { status: 400 }
            );
        }

        // Get client details from database
        const clientResult = await pool.query(
            'SELECT id, name FROM clients WHERE id = $1 LIMIT 1',
            [clientId]
        );

        if (clientResult.rows.length === 0) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 });
        }

        const client = clientResult.rows[0];

        // Get components with agents
        const componentsWithAgents = await getClientComponentsWithAgents(clientId);

        // Group by category
        const groupedByCategory = componentsWithAgents.reduce((acc, item) => {
            const category = item.category || 'Sin categoría';
            if (!acc[category]) {
                acc[category] = [];
            }
            acc[category].push(item);
            return acc;
        }, {} as Record<string, typeof componentsWithAgents>);

        return NextResponse.json({
            client,
            componentsWithAgents,
            groupedByCategory,
            totalComponents: componentsWithAgents.length,
            totalAgents: new Set(
                componentsWithAgents.flatMap((c) =>
                    c.agents.map((a: any) => a.userId)
                )
            ).size,
        });
    } catch (error) {
        console.error('Error fetching client components with agents:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
