'use client';

import { useState, useEffect, useMemo } from 'react';
import { useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';

import { Checkbox } from '@/components/ui/checkbox';
import type { DashboardMenuDefinition, DashboardMenuPermissionCode } from '@/lib/dashboard-menu-config';

interface Role {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
}

interface RoleFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    type: 'internal' | 'external';
    roleToEdit?: Role | null;
}

type MenuPermissionValue = DashboardMenuPermissionCode | 'NONE';

export function RoleFormModal({
    isOpen,
    onClose,
    onSuccess,
    type,
    roleToEdit,
}: RoleFormModalProps) {
    const locale = useLocale();
    const isEnglish = String(locale || '').toLowerCase().startsWith('en');

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [active, setActive] = useState(true);
    const [loading, setLoading] = useState(false);
    const [menus, setMenus] = useState<DashboardMenuDefinition[]>([]);
    const [menuPermissions, setMenuPermissions] = useState<Record<string, MenuPermissionValue>>({});
    const [loadingMenus, setLoadingMenus] = useState(false);

    const menuLabelEn: Record<string, string> = {
        home: 'Home',
        support: 'Support',
        agenda: 'Agenda',
        documentation: 'Documents',
        services_contracted: 'Contracted Services',
        module_ai: 'AI Assistant',
        module_analytics: 'Analytics',
        module_kpis: 'KPIs',
        module_sales: 'Sales Center',
        module_admin: 'Administration',
        user_mgmt: 'Users',
        client_mgmt: 'Clients',
        role_mgmt: 'Roles',
        documentation_admin: 'Documents',
        agenda_admin: 'Agenda',
        kpi_config: 'KPIs',
        catalog_mgmt: 'Components',
    };

    const menuPathEn: Record<string, string> = {
        home: 'Home',
        support: 'Support',
        agenda: 'Agenda',
        documentation: 'Documents',
        services_contracted: 'Services > Contracted',
        module_ai: 'AI Assistant',
        module_analytics: 'Analytics',
        module_kpis: 'KPIs',
        module_sales: 'Sales Center',
        module_admin: 'Administration',
        user_mgmt: 'Administration > Users',
        client_mgmt: 'Administration > Clients',
        role_mgmt: 'Administration > Roles',
        documentation_admin: 'Administration > Documents',
        agenda_admin: 'Administration > Agenda',
        kpi_config: 'Administration > KPIs',
        catalog_mgmt: 'Administration > Components',
    };

    const groupedMenus = useMemo(() => {
        const sections: Array<{
            key: 'general' | 'modules' | 'admin';
            title: string;
            description: string;
            items: DashboardMenuDefinition[];
        }> = [
                {
                    key: 'general',
                    title: isEnglish ? 'Main menu' : 'Menu principal',
                    description: isEnglish ? 'Main sidebar options' : 'Opciones principales del sidebar',
                    items: [],
                },
                {
                    key: 'modules',
                    title: isEnglish ? 'Modules' : 'Modulos',
                    description: isEnglish ? 'Operational and analytics tools' : 'Herramientas operativas y de analisis',
                    items: [],
                },
                {
                    key: 'admin',
                    title: isEnglish ? 'Administration' : 'Administracion',
                    description: isEnglish ? 'Parent menu and admin submenus' : 'Menu padre y submenus administrativos',
                    items: [],
                },
            ];

        const byGroup = Object.fromEntries(sections.map((section) => [section.key, section]));
        menus.forEach((menu) => {
            byGroup[menu.group]?.items.push(menu);
        });

        return sections.filter((section) => section.items.length > 0);
    }, [menus, isEnglish]);

    useEffect(() => {
        if (isOpen) {
            setName(roleToEdit?.name || '');
            setDescription(roleToEdit?.description || '');
            setActive(roleToEdit?.active ?? true);
        }
    }, [isOpen, roleToEdit]);

    useEffect(() => {
        let cancelled = false;
        const loadMenuPermissions = async () => {
            if (!isOpen) return;

            setLoadingMenus(true);
            try {
                const params = new URLSearchParams({ roleType: type });
                if (roleToEdit?.id) params.set('roleId', roleToEdit.id);

                const res = await fetch(`/api/admin/role-menu-permissions?${params.toString()}`);
                if (!res.ok) throw new Error(isEnglish ? 'Could not load menus' : 'No se pudieron cargar los menus');

                const data = await res.json();
                if (cancelled) return;

                const nextMenus: DashboardMenuDefinition[] = data.menus || [];
                const nextPermissions: Record<string, MenuPermissionValue> = {};

                nextMenus.forEach((menu) => {
                    nextPermissions[menu.key] = menu.required ? 'VER' : 'NONE';
                });

                (data.assigned || []).forEach((item: { menuKey: string; permissionCode: DashboardMenuPermissionCode }) => {
                    if (item?.menuKey && nextPermissions[item.menuKey] !== undefined) {
                        nextPermissions[item.menuKey] = item.permissionCode;
                    }
                });

                setMenus(nextMenus);
                setMenuPermissions(nextPermissions);
            } catch (error) {
                console.error(error);
                if (!cancelled) {
                    toast.error(isEnglish ? 'Error loading menu access' : 'Error cargando accesos de menu');
                    setMenus([]);
                    setMenuPermissions({});
                }
            } finally {
                if (!cancelled) setLoadingMenus(false);
            }
        };

        loadMenuPermissions();
        return () => { cancelled = true; };
    }, [isOpen, roleToEdit?.id, type, isEnglish]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);

        try {
            const url = roleToEdit
                ? `/api/admin/roles/${type}/${roleToEdit.id}`
                : `/api/admin/roles/${type}`;

            const method = roleToEdit ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description, active }),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                if (res.status === 409 || (data.error && data.error.includes('unique constraint'))) {
                    throw new Error('YA_EXISTE');
                }
                throw new Error(data.error || 'Error saving role');
            }

            const savedRole = await res.json().catch(() => null);
            const roleIdToSave = roleToEdit?.id || savedRole?.id;

            if (roleIdToSave) {
                const permissionsPayload = Object.entries(menuPermissions)
                    .filter(([, permissionCode]) => permissionCode !== 'NONE')
                    .map(([menuKey, permissionCode]) => ({
                        menuKey,
                        permissionCode,
                    }));

                const permissionsRes = await fetch('/api/admin/role-menu-permissions', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        roleId: roleIdToSave,
                        roleType: type,
                        permissions: permissionsPayload,
                    }),
                });

                if (!permissionsRes.ok) {
                    const permErr = await permissionsRes.json().catch(() => ({}));
                    throw new Error(permErr.error || 'Error saving menu permissions');
                }
            }

            toast.success(
                roleToEdit
                    ? (isEnglish ? 'Role updated successfully' : 'Rol actualizado correctamente')
                    : (isEnglish ? 'Role created successfully' : 'Rol creado correctamente')
            );
            onSuccess();
            onClose();
        } catch (error: unknown) {
            console.error(error);
            const errorMessage = error instanceof Error ? error.message : (isEnglish ? 'Error saving role' : 'Error al guardar el rol');
            if (errorMessage === 'YA_EXISTE') {
                toast.error(isEnglish ? 'Error: A profile with this name already exists' : 'Error: Ya existe un perfil con ese nombre');
            } else {
                toast.error(errorMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[1100px] rounded-[2rem] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-blue-800 uppercase tracking-tight">
                        {roleToEdit
                            ? (isEnglish ? 'Edit Role' : 'Editar Rol')
                            : (isEnglish ? 'Create New Role' : 'Crear Nuevo Rol')}
                    </DialogTitle>
                    <DialogDescription className="font-bold text-slate-400 text-xs">
                        {type === 'internal'
                            ? (isEnglish ? 'INTERNAL PROFILE MANAGEMENT FOR AGENTS' : 'GESTION DE PERFIL INTERNO PARA AGENTES')
                            : (isEnglish ? 'EXTERNAL PROFILE MANAGEMENT FOR CLIENTS' : 'GESTION DE PERFIL EXTERNO PARA CLIENTES')}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-6 mt-4">
                    <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name" className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                    {isEnglish ? 'Profile Name' : 'Nombre del Perfil'}
                                </Label>
                                <Input
                                    id="name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="h-11 rounded-xl border-slate-200 font-bold focus:ring-4 focus:ring-blue-100/50 focus:border-blue-200 transition-all uppercase"
                                    placeholder={isEnglish ? 'EX: TRAFFICKER' : 'EJ: TRAFFICKER'}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="description" className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                    {isEnglish ? 'Description' : 'Descripcion'}
                                </Label>
                                <Textarea
                                    id="description"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="rounded-xl border-slate-200 font-bold focus:ring-4 focus:ring-blue-100/50 focus:border-blue-200 transition-all min-h-[100px]"
                                    placeholder={isEnglish ? 'Describe this profile responsibilities...' : 'Describa las responsabilidades de este perfil...'}
                                />
                            </div>

                            <div
                                className="flex items-center gap-3 p-4 bg-blue-50/50 rounded-2xl border border-blue-100 cursor-pointer hover:bg-blue-100/50 transition-colors"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setActive(!active);
                                }}
                            >
                                <Checkbox
                                    checked={active}
                                    onCheckedChange={(checked) => setActive(!!checked)}
                                    onClick={(e) => e.stopPropagation()}
                                />
                                <div className="space-y-0.5 pointer-events-none">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-800 cursor-pointer">{isEnglish ? 'Profile Status' : 'Estado del Perfil'}</Label>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{isEnglish ? 'ENABLE OR DISABLE IN THE SYSTEM' : 'HABILITAR O DESHABILITAR EN EL SISTEMA'}</p>
                                </div>
                            </div>

                        </div>

                        <div className="space-y-4 rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50 to-white p-5 shadow-sm">
                            <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                                <div>
                                    <Label className="text-xs font-black uppercase tracking-[0.18em] text-blue-700">
                                        {isEnglish ? 'Menu Access' : 'Accesos de Menu'}
                                    </Label>
                                    <p className="text-sm font-semibold text-slate-700 mt-1">
                                        {isEnglish
                                            ? 'Assign view, limited edit, or full edit permissions for menus'
                                            : 'Asigna permisos de vista, edicion limitada o edicion total para los menus'}
                                    </p>
                                </div>
                                <div className="inline-flex items-center rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-black uppercase tracking-wider text-blue-700">
                                    {Object.values(menuPermissions).filter(v => v !== 'NONE').length} {isEnglish ? 'menus assigned' : 'menus asignados'}
                                </div>
                            </div>

                            {loadingMenus ? (
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-500 py-5 px-4 rounded-xl border border-slate-100 bg-white">
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                    {isEnglish ? 'Loading menus...' : 'Cargando menus...'}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-blue-100 bg-white p-3">
                                    <div className="grid grid-cols-[1fr_120px] gap-3 px-3 pb-2">
                                        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{isEnglish ? 'Menu' : 'Menu'}</p>
                                        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{isEnglish ? 'Permission' : 'Permiso'}</p>
                                    </div>
                                    <div className="max-h-[520px] overflow-y-auto pr-1 space-y-4">
                                        {groupedMenus.map((section) => (
                                            <div key={section.key} className="space-y-2">
                                                <div className="px-2">
                                                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-700">
                                                        {section.title}
                                                    </p>
                                                    <p className="text-[11px] font-semibold text-slate-400">
                                                        {section.description}
                                                    </p>
                                                </div>

                                                <div className="space-y-2">
                                                    {section.items.map((menu) => {
                                                        const isSubmenu = !!menu.parentKey;
                                                        const displayLabel = isEnglish ? (menuLabelEn[menu.key] || menu.label) : menu.label;
                                                        const displayPath = isEnglish ? (menuPathEn[menu.key] || menu.menuPathLabel) : menu.menuPathLabel;

                                                        return (
                                                            <div
                                                                key={menu.key}
                                                                className={`grid grid-cols-[1fr_120px] items-center gap-3 rounded-xl border px-3 py-3 ${isSubmenu ? 'border-blue-100 bg-blue-50/60 ml-4' : 'border-slate-100 bg-slate-50'
                                                                    }`}
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${isSubmenu
                                                                            ? 'bg-blue-100 text-blue-700'
                                                                            : 'bg-slate-200 text-slate-700'
                                                                            }`}>
                                                                            {isSubmenu ? 'Submenu' : 'Menu'}
                                                                        </span>
                                                                        <p className="text-sm font-black text-slate-800 truncate uppercase tracking-wide">
                                                                            {displayLabel}
                                                                        </p>
                                                                        {menu.required && (
                                                                            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-700">
                                                                                {isEnglish ? 'Required' : 'Obligatorio'}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-[11px] font-bold text-slate-400 truncate mt-1">
                                                                        {displayPath}
                                                                    </p>
                                                                </div>
                                                                <select
                                                                    value={menuPermissions[menu.key] || 'NONE'}
                                                                    onChange={(e) => setMenuPermissions((prev) => ({
                                                                        ...prev,
                                                                        [menu.key]: e.target.value as MenuPermissionValue,
                                                                    }))}
                                                                    disabled={menu.required}
                                                                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold uppercase tracking-wider text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                                                >
                                                                    {!menu.required && <option value="NONE">{isEnglish ? 'No access' : 'Sin acceso'}</option>}
                                                                    <option value="VER">{isEnglish ? 'View' : 'Vista'}</option>
                                                                    <option value="EDITAR_LIMITADO">{isEnglish ? 'Limited edit' : 'Edicion limitada'}</option>
                                                                    <option value="EDITAR_TOTAL">{isEnglish ? 'Full edit' : 'Edicion total'}</option>
                                                                </select>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                    <DialogFooter className="gap-3">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={onClose}
                            className="rounded-xl font-bold uppercase text-[10px] tracking-widest"
                        >
                            {isEnglish ? 'Cancel' : 'Cancelar'}
                        </Button>
                        <Button
                            type="submit"
                            disabled={loading}
                            className="bg-blue-100 hover:bg-blue-200 border border-blue-200 text-blue-800 px-8 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-100/40 transition-all active:scale-[0.98]"
                        >
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEnglish ? 'Save Changes' : 'Guardar Cambios'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
