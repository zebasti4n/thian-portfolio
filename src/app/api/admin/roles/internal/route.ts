import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';

export async function GET(request: Request) {
    try {
        const user = await getUserFromRequest();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        // Check if user is admin
        const userCheck = await pool.query(
            "SELECT user_type FROM users WHERE id = $1",
            [user.id]
        );
        const userType = userCheck.rows[0]?.user_type;
        if (!userType || !['administrador', 'admin', 'super_admin'].includes(userType.toLowerCase())) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const result = await pool.query(
            "SELECT * FROM internal_profiles ORDER BY name"
        );

        return NextResponse.json(result.rows);
    } catch (error) {
        console.error('Error fetching internal roles:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function POST(request: Request) {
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
        const { name, description, active = true } = body;

        if (!name) {
            return NextResponse.json({ error: 'Name is required' }, { status: 400 });
        }

        const result = await pool.query(
            "INSERT INTO internal_profiles (name, description, active) VALUES ($1, $2, $3) RETURNING *",
            [name, description, active]
        );

        return NextResponse.json(result.rows[0]);
    } catch (error: any) {
        console.error('Error creating internal role:', error);
        if (error.code === '23505') {
            return NextResponse.json(
                { error: `El nombre '${error.detail.match(/\((.*?)\)/g)[1].replace(/[()]/g, '')}' ya está en uso.` },
                { status: 409 }
            );
        }
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
