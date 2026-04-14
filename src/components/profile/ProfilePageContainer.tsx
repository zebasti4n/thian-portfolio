'use client';

import { useEffect, useState } from 'react';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function ProfilePageContainer() {
    const t = useTranslations('dashboard.profile');
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/user/profile');
            if (!res.ok) throw new Error('Failed to load profile');
            const data = await res.json();
            setProfile(data);
        } catch (err) {
            console.error(err);
            setError(t('loadError'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">{t('loading')}</p>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="text-center py-12">
                <p className="text-red-500">{error || t('notFound')}</p>
            </div>
        );
    }

    return (
        <ProfileEditor
            initialProfile={profile}
            onUpdate={fetchProfile}
        />
    );
}
