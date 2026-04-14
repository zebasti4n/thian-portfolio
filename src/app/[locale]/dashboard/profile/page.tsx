'use client';

import { ProfilePageContainer } from '@/components/profile/ProfilePageContainer';
import DashboardLayout from '@/components/DashboardLayout';
import { useTranslations } from 'next-intl';

export default function ProfilePage() {
    const t = useTranslations('dashboard.profile');

    return (
        <DashboardLayout>
            <div className="container mx-auto py-6 max-w-5xl">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t('title')}</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {t('subtitle')}
                    </p>
                </div>

                <ProfilePageContainer />
            </div>
        </DashboardLayout>
    );
}
