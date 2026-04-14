import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';
import {
    getAccessibleComponentsForInternalUser,
    getAccessibleComponentsForExternalUser,
    checkInternalUserPermission,
    checkExternalUserPermission,
    getAgentsForComponent,
    getClientComponentsWithAgents,
} from '@/lib/component-roles';

// GET /api/components/accessible
// Get all components accessible by the current user
export async function GET(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get user data to determine type from database
        const userResult = await pool.query(
            'SELECT user_type, client_id FROM users WHERE id = $1 LIMIT 1',
            [user.id]
        );

        if (userResult.rows.length === 0) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 });
        }

        const userData = userResult.rows[0];
        let components;

        if (userData.user_type === 'agent') {
            // Internal user - get all accessible components
            components = await getAccessibleComponentsForInternalUser(user.id);
        } else if (userData.user_type === 'customer' && userData.client_id) {
            // External user - get contracted components for their client
            components = await getAccessibleComponentsForExternalUser(
                user.id,
                userData.client_id
            );
        } else {
            return NextResponse.json(
                { error: 'Invalid user type or missing client' },
                { status: 400 }
            );
        }

        return NextResponse.json({
            components,
            totalComponents: components.length,
            userType: userData.user_type,
        });
    } catch (error) {
        console.error('Error fetching accessible components:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
