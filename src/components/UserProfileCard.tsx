'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { User, Briefcase, Shield, Building2, Users, Phone, Mail, Calendar } from 'lucide-react';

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

export function UserProfileCard() {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const response = await fetch('/api/user/profile');

            if (!response.ok) {
                throw new Error('Failed to fetch profile');
            }

            const data = await response.json();
            setProfile(data);
        } catch (err) {
            console.error('Error fetching profile:', err);
            setError('No se pudo cargar el perfil');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-48" />
                    <Skeleton className="h-4 w-64 mt-2" />
                </CardHeader>
                <CardContent className="space-y-4">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (error || !profile) {
        return (
            <Card>
                <CardContent className="py-8">
                    <p className="text-center text-muted-foreground">{error || 'No se encontró información del perfil'}</p>
                </CardContent>
            </Card>
        );
    }

    const userTypeLabel = profile.user.userType === 'agent' ? 'Agente' :
        profile.user.userType === 'customer' ? 'Cliente' :
            profile.user.userType;

    const userTypeColor = profile.user.userType === 'agent' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
        'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';

    return (
        <div className="space-y-6">
            {/* Información Básica del Usuario */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <User className="h-5 w-5" />
                                {profile.user.name}
                            </CardTitle>
                            <CardDescription className="mt-1">
                                Información básica del usuario
                            </CardDescription>
                        </div>
                        <Badge className={userTypeColor}>
                            {userTypeLabel}
                        </Badge>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{profile.user.email}</span>
                        </div>

                        {profile.user.phone && (
                            <div className="flex items-center gap-2">
                                <Phone className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm">{profile.user.phone}</span>
                            </div>
                        )}

                        {profile.company && (
                            <div className="flex items-center gap-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm">{profile.company.name}</span>
                            </div>
                        )}

                        {profile.client && (
                            <div className="flex items-center gap-2">
                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm">{profile.client.name}</span>
                            </div>
                        )}

                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">
                                Desde {new Date(profile.user.createdAt).toLocaleDateString('es-ES', {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Roles y Perfiles */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Shield className="h-5 w-5" />
                        Roles y Perfiles
                    </CardTitle>
                    <CardDescription>
                        Tus perfiles y permisos asignados
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Internal Profiles (for Agents) */}
                    {profile.internalProfiles.length > 0 && (
                        <div>
                            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Perfiles Internos
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {profile.internalProfiles.map((prof) => (
                                    <Badge
                                        key={prof.id}
                                        variant="secondary"
                                        className="px-3 py-1"
                                    >
                                        {prof.name}
                                    </Badge>
                                ))}
                            </div>
                            {profile.internalProfiles.some(p => p.description) && (
                                <div className="mt-3 space-y-1">
                                    {profile.internalProfiles
                                        .filter(p => p.description)
                                        .map((prof) => (
                                            <p key={prof.id} className="text-xs text-muted-foreground">
                                                <span className="font-medium">{prof.name}:</span> {prof.description}
                                            </p>
                                        ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* External Profiles (for Customers) */}
                    {profile.externalProfiles.length > 0 && (
                        <div>
                            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                                <Briefcase className="h-4 w-4" />
                                Perfiles de Cliente
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {profile.externalProfiles.map((prof) => (
                                    <Badge
                                        key={prof.id}
                                        variant="outline"
                                        className="px-3 py-1 border-green-500 text-green-700 dark:text-green-400"
                                    >
                                        {prof.name}
                                    </Badge>
                                ))}
                            </div>
                            {profile.externalProfiles.some(p => p.description) && (
                                <div className="mt-3 space-y-1">
                                    {profile.externalProfiles
                                        .filter(p => p.description)
                                        .map((prof) => (
                                            <p key={prof.id} className="text-xs text-muted-foreground">
                                                <span className="font-medium">{prof.name}:</span> {prof.description}
                                            </p>
                                        ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* System Roles */}
                    {profile.systemRoles.length > 0 && (
                        <div>
                            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                                <Shield className="h-4 w-4" />
                                Roles del Sistema
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {profile.systemRoles.map((role) => (
                                    <Badge
                                        key={role.id}
                                        variant="default"
                                        className="px-3 py-1"
                                    >
                                        {role.name}
                                    </Badge>
                                ))}
                            </div>
                            {profile.systemRoles.some(r => r.description) && (
                                <div className="mt-3 space-y-1">
                                    {profile.systemRoles
                                        .filter(r => r.description)
                                        .map((role) => (
                                            <p key={role.id} className="text-xs text-muted-foreground">
                                                <span className="font-medium">{role.name}:</span> {role.description}
                                            </p>
                                        ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* No profiles message */}
                    {profile.totalProfiles === 0 && (
                        <div className="text-center py-8">
                            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">
                                No tienes perfiles o roles asignados aún.
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Contacta al administrador para obtener los permisos necesarios.
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Stats Summary */}
            {profile.totalProfiles > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {profile.internalProfiles.length > 0 && (
                        <Card>
                            <CardContent className="pt-6">
                                <div className="text-center">
                                    <div className="text-2xl font-bold">{profile.internalProfiles.length}</div>
                                    <p className="text-xs text-muted-foreground">Perfiles Internos</p>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {profile.externalProfiles.length > 0 && (
                        <Card>
                            <CardContent className="pt-6">
                                <div className="text-center">
                                    <div className="text-2xl font-bold">{profile.externalProfiles.length}</div>
                                    <p className="text-xs text-muted-foreground">Perfiles de Cliente</p>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {profile.systemRoles.length > 0 && (
                        <Card>
                            <CardContent className="pt-6">
                                <div className="text-center">
                                    <div className="text-2xl font-bold">{profile.systemRoles.length}</div>
                                    <p className="text-xs text-muted-foreground">Roles del Sistema</p>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
}
