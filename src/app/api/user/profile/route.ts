import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import { pool } from '@/lib/server/db';
import {
    getUserInternalProfiles,
    getUserExternalProfiles,
} from '@/lib/component-roles';

// GET /api/user/profile
// Get current user profile with their assigned roles/profiles
export async function GET(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Get user data safely
        let userData;
        try {
            // Try fetching all fields including avatar_url
            const userResult = await pool.query(
                `SELECT * FROM users WHERE id = $1 LIMIT 1`,
                [user.id]
            );

            if (userResult.rows.length === 0) {
                return NextResponse.json({ error: 'User not found' }, { status: 404 });
            }
            userData = userResult.rows[0];
        } catch (dbError) {
            console.error('Error fetching user details:', dbError);
            return NextResponse.json({ error: 'Database error fetching user' }, { status: 500 });
        }

        // 2. Get company info
        let company = null;
        if (userData.company_id) {
            try {
                const companyResult = await pool.query(
                    'SELECT id, name, code FROM companies WHERE id = $1 LIMIT 1',
                    [userData.company_id]
                );
                company = companyResult.rows[0] || null;
            } catch (e) { console.error('Error fetching company:', e); }
        }

        // 3. Get client info
        let client = null;
        if ((userData.user_type === 'customer' || userData.role === 'cliente') && userData.client_id) {
            try {
                const clientResult = await pool.query(
                    'SELECT id, name FROM clients WHERE id = $1 LIMIT 1',
                    [userData.client_id]
                );
                client = clientResult.rows[0] || null;
            } catch (e) { console.error('Error fetching client:', e); }
        }

        // 4. Get profiles (Internal/External)
        let internalProfiles: any[] = [];
        let externalProfiles: any[] = [];

        try {
            // Fetch internal profiles for any user type that might have them
            internalProfiles = await getUserInternalProfiles(user.id);

            // Fetch external profiles if it's a customer
            if ((userData.user_type === 'customer' || userData.role === 'cliente') && userData.client_id) {
                externalProfiles = await getUserExternalProfiles(user.id, userData.client_id);
            }
        } catch (e) { console.error('Error fetching component profiles:', e); }

        // 5. System roles (removed as requested)
        let systemRoles: any[] = [];

        return NextResponse.json({
            user: {
                id: userData.id,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                avatarUrl: userData.avatar_url || null,
                userType: userData.user_type || userData.role || 'user',
                preferences: userData.preferences || {},
                language: userData.preferences?.language || 'es',
                isActive: userData.is_active ?? true,
                createdAt: userData.created_at,
            },
            company,
            client,
            internalProfiles,
            externalProfiles,
            systemRoles,
            totalProfiles: internalProfiles.length + externalProfiles.length + systemRoles.length,
        });

    } catch (error) {
        console.error('CRITICAL Error fetching user profile:', error);
        return NextResponse.json(
            { error: 'Internal server error', details: String(error) },
            { status: 500 }
        );
    }
}

// PUT /api/user/profile
// Update current user profile
export async function PUT(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { name, phone, avatarUrl, password } = body;

        // Construct update query dynamically
        const updates: string[] = [];
        const values: any[] = [];
        let paramIndex = 1;

        if (name !== undefined) {
            updates.push(`name = $${paramIndex++}`);
            values.push(name);
        }

        if (phone !== undefined) {
            updates.push(`phone = $${paramIndex++}`);
            values.push(phone);
        }

        if (avatarUrl !== undefined) {
            updates.push(`avatar_url = $${paramIndex++}`);
            values.push(avatarUrl);
        }

        if (body.language !== undefined) {
            updates.push(`preferences = COALESCE(preferences, '{}'::jsonb) || jsonb_build_object('language', $${paramIndex++}::text)`);
            values.push(body.language);
        }

        // If password is provided (assuming you might want to handle it here, 
        // though typically auth provider handles it. For now, skipping password update in DB directly 
        // unless you rely on local auth table for passwords)

        updates.push(`updated_at = NOW()`);

        if (updates.length > 0) {
            // Add ID as the last parameter
            values.push(user.id);
            const query = `
                UPDATE users 
                SET ${updates.join(', ')} 
                WHERE id = $${paramIndex}
                RETURNING id, name, email, phone, avatar_url
            `;

            const result = await pool.query(query, values);

            return NextResponse.json({
                success: true,
                user: {
                    name: result.rows[0].name,
                    phone: result.rows[0].phone,
                    avatarUrl: result.rows[0].avatar_url
                }
            });
        }

        return NextResponse.json({ success: true, message: 'No changes made' });

    } catch (error) {
        console.error('Error updating profile:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
