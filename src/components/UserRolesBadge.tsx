'use client';

import { useUserProfile } from '@/hooks/useUserProfile';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { User, Shield, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

interface UserRolesBadgeProps {
    children?: React.ReactNode;
    className?: string;
}

export function UserRolesBadge({ children, className }: UserRolesBadgeProps) {
    const { profile, loading } = useUserProfile();

    // Si se pasa un "children" (custom trigger), renderizarlo siempre
    // Si no, usar el diseño por defecto (botón) que muestra skeleton mientras carga

    if (!children) {
        if (loading) {
            return <Skeleton className="h-8 w-32" />;
        }

        if (!profile) {
            return null;
        }
    }

    const allProfiles = profile ? [
        ...profile.internalProfiles.map(p => ({ ...p, type: 'internal' as const })),
        ...profile.externalProfiles.map(p => ({ ...p, type: 'external' as const })),
        ...profile.systemRoles.map(r => ({ ...r, type: 'system' as const })),
    ] : [];

    const primaryProfile = allProfiles[0];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                {children ? (
                    children
                ) : (
                    <Button variant="outline" size="sm" className={`gap-2 ${className}`}>
                        <User className="h-4 w-4" />
                        <span className="hidden md:inline-block">{profile?.user.name}</span>
                        {primaryProfile && (
                            <Badge variant="secondary" className="ml-1 hidden lg:inline-flex">
                                {primaryProfile.name}
                            </Badge>
                        )}
                        <ChevronDown className="h-3 w-3 opacity-50" />
                    </Button>
                )}
            </DropdownMenuTrigger>

            <DropdownMenuContent align={children ? "start" : "end"} className="w-64">
                {loading ? (
                    <div className="p-4 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-12 w-full mt-2" />
                    </div>
                ) : profile ? (
                    <>
                        <DropdownMenuLabel className="font-normal">
                            <div className="flex flex-col space-y-1">
                                <p className="text-sm font-medium leading-none">{profile.user.name}</p>
                                <p className="text-xs leading-none text-muted-foreground">
                                    {profile.user.email}
                                </p>
                            </div>
                        </DropdownMenuLabel>

                        <DropdownMenuSeparator />

                        <DropdownMenuItem asChild>
                            <Link href="/dashboard/profile" className="flex w-full items-center cursor-pointer font-medium">
                                <User className="mr-2 h-4 w-4" />
                                <span>Información Personal</span>
                            </Link>
                        </DropdownMenuItem>

                        <DropdownMenuSeparator />

                        <div className="px-2 py-1.5">
                            <div className="flex items-center gap-2 mb-2">
                                <Shield className="h-3 w-3 text-muted-foreground" />
                                <span className="text-[10px] uppercase text-muted-foreground font-semibold">Roles Activos</span>
                            </div>

                            <div className="flex flex-wrap gap-1">
                                {allProfiles.slice(0, 3).map((p, i) => (
                                    <Badge key={i} variant="secondary" className="text-[10px] px-1.5 py-0 h-5 font-normal">
                                        {p.name}
                                    </Badge>
                                ))}
                                {allProfiles.length > 3 && (
                                    <span className="text-[10px] text-muted-foreground self-center ml-1">
                                        +{allProfiles.length - 3} más...
                                    </span>
                                )}
                                {allProfiles.length === 0 && (
                                    <span className="text-[10px] text-muted-foreground italic">Sin roles asignados</span>
                                )}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="p-4 text-sm text-red-500">
                        Error al cargar perfil
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
