'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Plus,
    Pencil,
    Trash2,
    Shield,
    Loader2,
    Filter,
    Eye,
} from 'lucide-react';
import { RoleFormModal } from '@/components/roles/RoleFormModal';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import DashboardLayout from '@/components/DashboardLayout';
import { Input } from '@/components/ui/input';

interface Role {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
    type?: 'system' | 'internal';
}

export default function RolesPage() {
    const [roles, setRoles] = useState<Role[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedRole, setSelectedRole] = useState<Role | null>(null);
    const [roleToDelete, setRoleToDelete] = useState<{ id: string } | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [canManageRoles, setCanManageRoles] = useState(true);
    const t = useTranslations('rolePage');

    const fetchRoles = React.useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/roles');
            if (res.ok) {
                const data = await res.json();
                if (data.success) {
                    setRoles(data.roles || []);
                }
            }
        } catch (error) {
            console.error('Error fetching roles:', error);
            toast.error(t('messages.loadError'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRoles();
    }, [fetchRoles]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch('/api/auth/me');
                if (!res.ok) return;
                const data = await res.json();
                const roleRaw = String(data?.user?.role || data?.role || '').toLowerCase();
                const isAdmin = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleRaw);
                if (isAdmin) {
                    if (!cancelled) setCanManageRoles(true);
                    return;
                }

                const perms = data?.user?.dashboardMenuPermissions || data?.dashboardMenuPermissions || {};
                const hasExplicit = Object.keys(perms).length > 0;
                const roleMgmtPermission = perms?.role_mgmt;
                const moduleAdminPermission = perms?.module_admin;

                if (!hasExplicit) {
                    if (!cancelled) setCanManageRoles(true);
                    return;
                }

                const canEditByRoleMgmt =
                    roleMgmtPermission === 'EDITAR_LIMITADO' ||
                    roleMgmtPermission === 'EDITAR_TOTAL';

                // If role_mgmt is not editable, keep this page in visualization mode,
                // even if parent admin menu is visible.
                const readOnlyByRoleMgmt =
                    roleMgmtPermission === 'VER' ||
                    (!canEditByRoleMgmt && moduleAdminPermission === 'VER') ||
                    !canEditByRoleMgmt;

                if (!cancelled) setCanManageRoles(!readOnlyByRoleMgmt);
            } catch {
                if (!cancelled) setCanManageRoles(true);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const handleCreate = React.useCallback(() => {
        if (!canManageRoles) return;
        setSelectedRole(null);
        setIsModalOpen(true);
    }, [canManageRoles]);

    const handleEdit = React.useCallback((role: Role) => {
        if (!canManageRoles) return;
        setSelectedRole(role);
        setIsModalOpen(true);
    }, [canManageRoles]);

    const handleCloseModal = React.useCallback(() => {
        setIsModalOpen(false);
        setSelectedRole(null);
    }, []);

    const handleDeleteClick = React.useCallback((id: string) => {
        if (!canManageRoles) return;
        setRoleToDelete({ id });
    }, [canManageRoles]);

    const confirmDelete = React.useCallback(async () => {
        if (!roleToDelete) return;

        try {
            const res = await fetch(`/api/admin/roles/internal/${roleToDelete.id}`, {
                method: 'DELETE',
            });

            if (!res.ok) throw new Error('Error deleting role');

            toast.success(t('messages.deleteSuccess'));
            fetchRoles();
        } catch (error) {
            console.error(error);
            toast.error(t('messages.deleteError'));
        } finally {
            setRoleToDelete(null);
        }
    }, [roleToDelete, fetchRoles]);

    const filteredRoles = React.useMemo(() => roles.filter(r =>
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    ), [roles, searchQuery]);

    const handleCloseDeleteDialog = React.useCallback(() => {
        setRoleToDelete(null);
    }, []);

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-[#F8FAFC]/50 p-4 md:p-8 font-sans">
                {loading ? (
                    <div className="flex h-[60vh] items-center justify-center">
                        <div className="flex flex-col items-center gap-4">
                            <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                            <p className="text-slate-500 font-bold animate-pulse text-xs uppercase tracking-[0.2em]">{t('loading')}</p>
                        </div>
                    </div>
                ) : (
                    <div className="max-w-6xl mx-auto space-y-8">
                        {/* Header Section */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-blue-100 border border-blue-200 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-100/50 transition-all">
                                    <Shield className="text-blue-800 w-7 h-7" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h1 className="text-3xl font-black text-slate-800 tracking-tight">{t('title')}</h1>
                                        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 border border-blue-200/50 px-3 py-1 rounded-full font-black text-[10px] tracking-widest shadow-none transition-all">
                                            {t('rolesCount', { count: roles.length })}
                                        </Badge>
                                    </div>
                                    <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mt-1">{t('subtitle')}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="relative group">
                                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                    <Input
                                        placeholder={t('searchPlaceholder')}
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 h-11 w-64 bg-white border-slate-100 rounded-xl font-bold text-xs uppercase tracking-wider focus:ring-4 focus:ring-blue-100/50 focus:border-blue-200 transition-all shadow-sm"
                                    />
                                </div>
                                {canManageRoles ? (
                                    <Button
                                        onClick={handleCreate}
                                        className="h-11 px-6 rounded-xl bg-blue-100 hover:bg-blue-200 border border-blue-200 text-blue-800 font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-100/40 transition-all active:scale-[0.98] flex items-center gap-2"
                                    >
                                        <Plus size={16} /> {t('newRole')}
                                    </Button>
                                ) : (
                                    <div className="h-11 px-4 rounded-xl border border-blue-200 bg-blue-100 text-blue-800 font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-sm">
                                        <Eye size={14} />
                                        Visualización
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Content Section */}
                        <div className="space-y-6">
                            <div className="flex items-baseline justify-between border-b border-slate-200/60 pb-4">
                                <h2 className="font-black text-xs uppercase tracking-[0.2em] text-blue-800 border-b-2 border-blue-800 pb-4 -mb-4.5">
                                    {t('sectionTitle')}
                                </h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredRoles.length === 0 ? (
                                    <div className="col-span-full py-20 bg-white rounded-[2.5rem] border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4">
                                        <Shield size={40} className="opacity-20" />
                                        <p className="font-black text-xs uppercase tracking-widest">{t('noRoles')}</p>
                                    </div>
                                ) : (
                                    filteredRoles.map((role) => (
                                        <RoleCard key={role.id} role={role} onEdit={handleEdit} onDelete={handleDeleteClick} t={t} canManageRoles={canManageRoles} />
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {canManageRoles && (
                    <RoleFormModal
                        isOpen={isModalOpen}
                        onClose={handleCloseModal}
                        onSuccess={fetchRoles}
                        type="internal"
                        roleToEdit={selectedRole}
                    />
                )}

                <AlertDialog open={canManageRoles && !!roleToDelete} onOpenChange={handleCloseDeleteDialog}>
                    <AlertDialogContent className="rounded-[2.5rem] p-8">
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-xl font-black text-slate-800">{t('deleteModal.title')}</AlertDialogTitle>
                            <AlertDialogDescription className="font-bold text-slate-500">
                                {t('deleteModal.description')}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter className="gap-3 mt-6">
                            <AlertDialogCancel className="rounded-xl border-slate-200 font-bold">{t('deleteModal.cancel')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={confirmDelete}
                                className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-black"
                            >
                                {t('deleteModal.confirm')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </DashboardLayout>
    );
}

function RoleCard({
    role,
    onEdit,
    onDelete,
    t,
    canManageRoles,
}: {
    role: Role;
    onEdit: any;
    onDelete: any;
    t: any;
    canManageRoles: boolean;
}) {
    const isSystem = role.type === 'system';

    return (
        <Card className="group relative overflow-hidden bg-white border-slate-100 rounded-[2rem] shadow-sm hover:shadow-2xl hover:shadow-blue-100/30 transition-all duration-500">
            <div className={`absolute top-0 left-0 w-full h-1.5 ${isSystem ? 'bg-slate-300' : 'bg-blue-100 border-b border-blue-200/50'}`} />

            <CardHeader className="pb-3">
                <div className="flex items-center justify-between mb-2">
                    <Badge className={`rounded-md font-black text-[9px] uppercase tracking-widest shadow-none px-2 py-0.5 ${role.active !== false ? (isSystem ? 'bg-slate-100 text-slate-700' : 'bg-blue-100 text-blue-800 border-blue-200/50') : 'bg-slate-100 text-slate-400'}`}>
                        {role.active !== false ? t('card.active') : t('card.inactive')}
                    </Badge>
                    {isSystem && (
                        <Badge variant="outline" className="text-[8px] font-black border-slate-200 text-slate-400">{t('card.system')}</Badge>
                    )}
                </div>
                <CardTitle className="text-xl font-black text-slate-800 uppercase tracking-tight group-hover:text-blue-800 transition-colors">
                    {role.name}
                </CardTitle>
                <CardDescription className="font-bold text-slate-400 text-[11px] leading-relaxed line-clamp-2 h-8">
                    {role.description || t('card.noDescription')}
                </CardDescription>
            </CardHeader>

            <CardContent>
                <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                    <div className="flex items-center gap-1.5 text-slate-400">
                        <Shield size={14} />
                        <span className="text-[10px] font-black uppercase tracking-wider">
                            {isSystem ? t('card.predefined') : t('card.custom')}
                        </span>
                    </div>

                    {!isSystem && canManageRoles && (
                        <div className="flex gap-2">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-900"
                                onClick={() => onEdit(role)}
                            >
                                <Pencil size={14} />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="w-9 h-9 rounded-xl hover:bg-red-50 text-slate-400 hover:text-red-600"
                                onClick={() => onDelete(role.id)}
                            >
                                <Trash2 size={14} />
                            </Button>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}



