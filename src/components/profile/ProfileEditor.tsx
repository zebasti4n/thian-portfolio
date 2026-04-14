'use client';


import { useTranslations } from 'next-intl';
import { useState, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Loader2, Upload, User, Mail, Building, Phone, Camera, Save, Globe } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { toast } from 'react-hot-toast';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useRouter } from 'next/navigation';

interface UserProfile {
    user: {
        id: string;
        name: string;
        email: string;
        phone: string | null;
        avatarUrl: string | null;
        userType: string;
        isActive: boolean;
        createdAt: string;
        preferences?: any;
        language?: string;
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
    internalProfiles: Array<{ id: string; name: string }>;
    externalProfiles: Array<{ id: string; name: string }>;
    systemRoles: Array<{ id: string; name: string }>;
}

interface ProfileEditorProps {
    initialProfile: UserProfile;
    onUpdate?: () => void;
}

export function ProfileEditor({ initialProfile, onUpdate }: ProfileEditorProps) {
    const t = useTranslations('dashboard.profile');
    const router = useRouter();
    const [name, setName] = useState(initialProfile.user.name || '');
    const [phone, setPhone] = useState(initialProfile.user.phone || '');
    const [avatarUrl, setAvatarUrl] = useState(initialProfile.user.avatarUrl || '');
    const [language, setLanguage] = useState(initialProfile.user.language || 'es');

    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Read-only profile data
    const profile = initialProfile;

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        try {
            setUploading(true);
            const file = e.target.files?.[0];
            if (!file) return;

            // 1. Upload file to Supabase Storage ('avatars' bucket)
            const fileExt = file.name.split('.').pop();
            const fileName = `${profile.user.id}-${Math.random()}.${fileExt}`;
            const filePath = `${fileName}`;

            // Upload directly to 'avatars' bucket
            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, file);

            if (uploadError) {
                console.error('Upload error details:', uploadError);
                throw uploadError;
            }

            // 2. Get Public URL from 'avatars' bucket
            const { data } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);

            const publicUrl = data.publicUrl;

            console.log('New Avatar URL:', publicUrl);
            setAvatarUrl(publicUrl);
            console.log('New Avatar URL:', publicUrl);
            setAvatarUrl(publicUrl);
            toast.success(t('personalInfo.imageReady'));

        } catch (error) {
            console.error('Error uploading avatar:', error);
            toast.error(t('personalInfo.uploadError'));
        } finally {
            setUploading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);

            const res = await fetch('/api/user/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    phone,
                    avatarUrl,
                    language
                })
            });

            if (!res.ok) throw new Error('Failed to update profile');

            if (!res.ok) throw new Error('Failed to update profile');

            toast.success(t('personalInfo.updateSuccess'));

            // If language changed, we might need to refresh or redirect to apply locale
            if (language !== initialProfile.user.language) {
                // Set cookie for locale
                document.cookie = `NEXT_LOCALE=${language}; path=/; max-age=31536000`; // 1 year
                toast(t('personalInfo.languageUpdated'), { icon: '🌐' });

                // Small delay to allow toast to be seen
                setTimeout(() => {
                    // Force reload to apply new locale at root
                    window.location.href = `/${language}/dashboard/profile`;
                }, 1000);
            } else {
                if (onUpdate) onUpdate();
            }

        } catch (error) {
            console.error('Error saving profile:', error);
            toast.error(t('personalInfo.updateError'));
        } finally {
            setSaving(false);
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(part => part[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    return (
        <div className="grid gap-6 md:grid-cols-2">
            {/* Left Column: Personal Info & Edit */}
            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>{t('personalInfo.title')}</CardTitle>
                        <CardDescription>
                            {t('personalInfo.description')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Avatar Section */}
                        <div className="flex flex-col items-center justify-center space-y-4">
                            <div className="relative group">
                                <Avatar className="h-32 w-32 border-4 border-white shadow-lg cursor-pointer">
                                    <AvatarImage src={avatarUrl || ''} alt={name} className="object-cover" />
                                    <AvatarFallback className="text-3xl bg-blue-100 text-blue-600">
                                        {getInitials(name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div
                                    className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <Camera className="h-8 w-8" />
                                </div>
                                {uploading && (
                                    <div className="absolute inset-0 bg-white/80 rounded-full flex items-center justify-center">
                                        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                                    </div>
                                )}
                            </div>

                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={handleAvatarUpload}
                            />

                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                            >
                                <Upload className="mr-2 h-4 w-4" />
                                {t('personalInfo.uploadPhoto')}
                            </Button>
                        </div>

                        <Separator />

                        {/* Edit Form */}
                        <div className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="name">{t('personalInfo.fullName')}</Label>
                                <div className="relative">
                                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="phone">{t('personalInfo.phone')}</Label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="phone"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        className="pl-9"
                                        placeholder="+1 234 567 890"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="language">{t('personalInfo.language')}</Label>
                                <Select value={language} onValueChange={setLanguage}>
                                    <SelectTrigger className="w-full pl-9 relative">
                                        <Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground z-10" />
                                        <SelectValue placeholder={t('personalInfo.languageOptions.select')} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="es">{t('personalInfo.languageOptions.es')}</SelectItem>
                                        <SelectItem value="en">{t('personalInfo.languageOptions.en')}</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">
                                    {t('personalInfo.languageHelp')}
                                </p>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="justify-end">
                        <Button onClick={handleSave} disabled={saving}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <Save className="mr-2 h-4 w-4" />
                            {saving ? t('personalInfo.saving') : t('personalInfo.save')}
                        </Button>
                    </CardFooter>
                </Card>
            </div>

            {/* Right Column: Read-Only Info (Company, Roles) */}
            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>{t('accountInfo.title')}</CardTitle>
                        <CardDescription>
                            {t('accountInfo.description')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid gap-2">
                            <Label>{t('accountInfo.email')}</Label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    value={profile.user.email}
                                    disabled
                                    className="pl-9 bg-gray-50 text-gray-600"
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {t('accountInfo.emailHelp')}
                            </p>
                        </div>

                        {(profile.company || profile.client) && (
                            <div className="grid gap-2">
                                <Label>{profile.company ? t('accountInfo.company') : t('accountInfo.client')}</Label>
                                <div className="relative">
                                    <Building className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        value={profile.company?.name || profile.client?.name || ''}
                                        disabled
                                        className="pl-9 bg-gray-50 text-gray-600"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="pt-4">
                            <h4 className="text-sm font-medium mb-3">{t('accountInfo.rolesTitle')}</h4>
                            <div className="flex flex-wrap gap-2">
                                {profile.internalProfiles.map((role: any) => (
                                    <Badge key={role.id} variant="secondary" className="bg-blue-50 text-blue-700 border-blue-100">
                                        {role.name}
                                    </Badge>
                                ))}
                                {profile.internalProfiles.length === 0 && (
                                    <span className="text-sm text-muted-foreground italic">{t('accountInfo.noRoles')}</span>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
