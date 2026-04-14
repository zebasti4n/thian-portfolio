import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const user = await getUserFromRequest();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        // Check admin
        const userCheck = await pool.query(
            "SELECT user_type FROM users WHERE id = $1",
            [user.id]
        );
        const userType = userCheck.rows[0]?.user_type;
        if (!userType || !['administrador', 'admin', 'super_admin'].includes(userType.toLowerCase())) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const body = await request.json();
        const { name, description, active } = body;
        const { id } = params;

        const result = await pool.query(
            "UPDATE internal_profiles SET name = $1, description = $2, active = COALESCE($3, active), updated_at = NOW() WHERE id = $4 RETURNING *",
            [name, description, active, id]
        );

        if (result.rows.length === 0) {
            return NextResponse.json({ error: 'Role not found' }, { status: 404 });
        }

        return NextResponse.json(result.rows[0]);
    } catch (error: any) {
        console.error('Error updating internal role:', error);
        if (error.code === '23505') {
            return NextResponse.json(
                { error: `El nombre '${error.detail.match(/\((.*?)\)/g)[1].replace(/[()]/g, '')}' ya está en uso.` },
                { status: 409 }
            );
        }
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const user = await getUserFromRequest();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        // Check admin
        const userCheck = await pool.query(
            "SELECT user_type FROM users WHERE id = $1",
            [user.id]
        );
        const userType = userCheck.rows[0]?.user_type;
        if (!userType || !['administrador', 'admin', 'super_admin'].includes(userType.toLowerCase())) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { id } = params;

        await pool.query(
            "DELETE FROM role_menu_permissions WHERE role_type = 'internal' AND role_id = $1",
            [id]
        ).catch(() => null);

        // Soft delete
        const result = await pool.query(
            "UPDATE internal_profiles SET active = false WHERE id = $1 RETURNING *",
            [id]
        );

        if (result.rows.length === 0) {
            return NextResponse.json({ error: 'Role not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting internal role:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
