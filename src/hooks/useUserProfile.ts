'use client';

import { useEffect, useState } from 'react';

interface UserProfile {
    user: {
        id: string;
        name: string;
        email: string;
        phone: string | null;
        userType: string;
        isActive: boolean;
        createdAt: string;
    };
    company: {
        id: string;
        name: string;
        code: string;
    } | null;
    client: {
        id: string;
        name: string;
    } | null;
    internalProfiles: Array<{
        id: string;
        name: string;
        description: string | null;
    }>;
    externalProfiles: Array<{
        id: string;
        name: string;
        description: string | null;
    }>;
    systemRoles: Array<{
        id: string;
        name: string;
        description: string | null;
    }>;
    totalProfiles: number;
}

export function useUserProfile() {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await fetch('/api/user/profile');

            if (!response.ok) {
                throw new Error('Failed to fetch profile');
            }

            const data = await response.json();
            setProfile(data);
        } catch (err) {
            console.error('Error fetching profile:', err);
            setError(err instanceof Error ? err.message : 'Failed to load profile');
        } finally {
            setLoading(false);
        }
    };

    const hasInternalProfile = (profileName: string): boolean => {
        return profile?.internalProfiles.some(p => p.name === profileName) || false;
    };

    const hasExternalProfile = (profileName: string): boolean => {
        return profile?.externalProfiles.some(p => p.name === profileName) || false;
    };

    const hasSystemRole = (roleName: string): boolean => {
        return profile?.systemRoles.some(r => r.name === roleName) || false;
    };

    const isAgent = (): boolean => {
        return profile?.user.userType === 'agent';
    };

    const isCustomer = (): boolean => {
        return profile?.user.userType === 'customer';
    };

    return {
        profile,
        loading,
        error,
        refetch: fetchProfile,
        // Helper functions
        hasInternalProfile,
        hasExternalProfile,
        hasSystemRole,
        isAgent,
        isCustomer,
    };
}
