import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/supabase/server';
import {
    getAccessibleComponentsForInternalUser,
    checkInternalUserPermission,
    assignInternalProfileToUser,
    removeInternalProfileFromUser,
    getUserInternalProfiles,
} from '@/lib/component-roles';

// GET /api/profiles/internal
// Get internal profiles for the current user
export async function GET(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get user profiles
        const profiles = await getUserInternalProfiles(user.id);

        // Get accessible components
        const components = await getAccessibleComponentsForInternalUser(user.id);

        return NextResponse.json({
            profiles,
            components,
            totalComponents: components.length,
        });
    } catch (error) {
        console.error('Error fetching internal profiles:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// POST /api/profiles/internal
// Assign an internal profile to a user
export async function POST(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Check if user is admin (you should implement proper admin check)
        // For now, we'll allow any authenticated user

        const body = await request.json();
        const { userId, profileName } = body;

        if (!userId || !profileName) {
            return NextResponse.json(
                { error: 'userId and profileName are required' },
                { status: 400 }
            );
        }

        const result = await assignInternalProfileToUser(userId, profileName);

        if (!result.success) {
            return NextResponse.json({ error: result.error }, { status: 400 });
        }

        return NextResponse.json({
            success: true,
            message: `Profile ${profileName} assigned successfully`,
        });
    } catch (error) {
        console.error('Error assigning internal profile:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// DELETE /api/profiles/internal
// Remove an internal profile from a user
export async function DELETE(request: Request) {
    try {
        const user = await getUserFromRequest();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Check if user is admin (you should implement proper admin check)

        const body = await request.json();
        const { userId, profileId } = body;

        if (!userId || !profileId) {
            return NextResponse.json(
                { error: 'userId and profileId are required' },
                { status: 400 }
            );
        }

        const result = await removeInternalProfileFromUser(userId, profileId);

        if (!result.success) {
            return NextResponse.json({ error: result.error }, { status: 400 });
        }

        return NextResponse.json({
            success: true,
            message: 'Profile removed successfully',
        });
    } catch (error) {
        console.error('Error removing internal profile:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
