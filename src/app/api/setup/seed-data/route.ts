import { NextResponse } from 'next/server';
import { pool } from '@/lib/server/db';
import fs from 'fs';
import path from 'path';

export async function GET() {
    try {
        console.log('Running master data seeding...');

        const sqlPath = path.join(process.cwd(), 'database', '17-seed-business-data.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        await pool.query(sql);

        return NextResponse.json({
            success: true,
            message: 'Master data seeding applied successfully.'
        });
    } catch (error: any) {
        console.error('Seeding failed:', error);
        return NextResponse.json({ error: String(error.message || error) }, { status: 500 });
    }
}
