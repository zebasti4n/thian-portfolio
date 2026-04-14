import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';
import { getAgentsForComponent } from '@/lib/component-roles';

// GET /api/components/[id]/agents
// Get all agents assigned to a specific component
export async function GET(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const componentId = params.id;

        if (!componentId) {
            return NextResponse.json(
                { error: 'Component ID is required' },
                { status: 400 }
            );
        }

        // Get component details from database
        const componentResult = await pool.query(
            'SELECT * FROM service_components WHERE id = $1 LIMIT 1',
            [componentId]
        );

        if (componentResult.rows.length === 0) {
            return NextResponse.json(
                { error: 'Component not found' },
                { status: 404 }
            );
        }

        const component = componentResult.rows[0];

        // Get agents for this component
        const agents = await getAgentsForComponent(componentId);

        return NextResponse.json({
            component,
            agents,
            totalAgents: agents.length,
        });
    } catch (error) {
        console.error('Error fetching component agents:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
