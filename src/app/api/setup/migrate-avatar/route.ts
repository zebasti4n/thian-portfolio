import { NextResponse } from 'next/server';
import { pool } from '@/lib/server/db';

export async function GET() {
    try {
        console.log('Running user schema migration...');

        await pool.query(`
            ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);
            ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}'::jsonb;
        `);

        return NextResponse.json({
            success: true,
            message: 'Migration applied: avatar_url, phone, and preferences columns verified/added.'
        });
    } catch (error) {
        console.error('Migration failed:', error);
        return NextResponse.json({ error: String(error) }, { status: 500 });
    }
}
