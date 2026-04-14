// Role-based Access Control System
'use client'

import React, { createContext, useContext, useEffect, useState } from 'react';

export type UserRole = 'super_admin' | 'agency_admin' | 'company_admin' | 'sales_manager' | 'support_manager' | 'marketing_manager' | 'sales_rep' | 'support_agent' | 'customer' | 'viewer';

export interface Permission {
  resource: string;
  action: 'create' | 'read' | 'update' | 'delete' | 'manage';
  scope?: 'own' | 'company' | 'all';
}

export interface RolePermissions {
  [key: string]: Permission[];
}

// Define permissions for each role
const ROLE_PERMISSIONS: RolePermissions = {
  super_admin: [
    // Full access to everything
    { resource: '*', action: 'manage', scope: 'all' },
  ],
  agency_admin: [
    // Full company management
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'manage', scope: 'company' },
    { resource: 'support', action: 'manage', scope: 'company' },
    { resource: 'marketing', action: 'manage', scope: 'company' },
    { resource: 'customers', action: 'manage', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
    { resource: 'kpis', action: 'manage', scope: 'company' },
    { resource: 'settings', action: 'manage', scope: 'company' },
    { resource: 'users', action: 'manage', scope: 'company' },
    { resource: 'billing', action: 'read', scope: 'company' },
  ],
  company_admin: [
    // Company-level admin access
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'manage', scope: 'company' },
    { resource: 'support', action: 'manage', scope: 'company' },
    { resource: 'marketing', action: 'manage', scope: 'company' },
    { resource: 'customers', action: 'manage', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
    { resource: 'kpis', action: 'manage', scope: 'company' },
    { resource: 'settings', action: 'update', scope: 'company' },
    { resource: 'users', action: 'read', scope: 'company' },
  ],
  sales_manager: [
    // Sales-focused permissions
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'manage', scope: 'company' },
    { resource: 'customers', action: 'manage', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
    { resource: 'kpis', action: 'read', scope: 'company' },
  ],
  support_manager: [
    // Support-focused permissions
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'support', action: 'manage', scope: 'company' },
    { resource: 'customers', action: 'read', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
    { resource: 'kpis', action: 'read', scope: 'company' },
  ],
  marketing_manager: [
    // Marketing-focused permissions
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'marketing', action: 'manage', scope: 'company' },
    { resource: 'customers', action: 'read', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
    { resource: 'kpis', action: 'read', scope: 'company' },
  ],
  sales_rep: [
    // Limited sales access
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'create', scope: 'own' },
    { resource: 'sales', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'update', scope: 'own' },
    { resource: 'customers', action: 'read', scope: 'company' },
    { resource: 'customers', action: 'update', scope: 'own' },
  ],
  support_agent: [
    // Limited support access
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'support', action: 'create', scope: 'own' },
    { resource: 'support', action: 'read', scope: 'company' },
    { resource: 'support', action: 'update', scope: 'own' },
    { resource: 'customers', action: 'read', scope: 'company' },
  ],
  customer: [
    // Customer view - can see their own data across all modules
    { resource: 'dashboard', action: 'read', scope: 'own' },
    { resource: 'sales', action: 'read', scope: 'own' },
    { resource: 'sales', action: 'create', scope: 'own' },
    { resource: 'support', action: 'create', scope: 'own' },
    { resource: 'support', action: 'read', scope: 'own' },
    { resource: 'support', action: 'update', scope: 'own' },
    { resource: 'marketing', action: 'read', scope: 'own' },
    { resource: 'analytics', action: 'read', scope: 'own' },
    { resource: 'kpis', action: 'read', scope: 'own' },
    { resource: 'billing', action: 'read', scope: 'own' },
  ],
  viewer: [
    // Read-only access
    { resource: 'dashboard', action: 'read', scope: 'company' },
    { resource: 'sales', action: 'read', scope: 'company' },
    { resource: 'support', action: 'read', scope: 'company' },
    { resource: 'marketing', action: 'read', scope: 'company' },
    { resource: 'customers', action: 'read', scope: 'company' },
    { resource: 'analytics', action: 'read', scope: 'company' },
  ],
};

export interface PermissionUser {
  id: string;
  email: string;
  name: string;
  userType: UserRole;
  companyId: string;
  permissions?: Permission[];
}

interface PermissionsContextType {
  user: PermissionUser | null;
  permissions: Permission[];
  hasPermission: (resource: string, action: string, scope?: string) => boolean;
  canAccess: (resource: string) => boolean;
  isLoading: boolean;
}

const PermissionsContext = createContext<PermissionsContextType>({
  user: null,
  permissions: [],
  hasPermission: () => false,
  canAccess: () => false,
  isLoading: true,
});

export const usePermissions = () => {
  const context = useContext(PermissionsContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return context;
};

interface PermissionsProviderProps {
  children: React.ReactNode;
}

export const PermissionsProvider: React.FC<PermissionsProviderProps> = ({ children }) => {
  const [user, setUser] = useState<PermissionUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUserAndPermissions();
  }, []);

  const loadUserAndPermissions = async () => {
    try {
      setIsLoading(true);

      // Try to get user from localStorage first
      const storedUser = localStorage.getItem('user');

      if (storedUser) {
        const userData = JSON.parse(storedUser);
        setUser(userData);

        // Get permissions for the user's role
        const rolePermissions = ROLE_PERMISSIONS[userData.userType] || [];

        // Use role-based permissions (user.permissions is a different structure)
        setPermissions(rolePermissions);
      } else {
        // Try to fetch from API
        let response;
        try {
          response = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include', // Include cookies
            headers: {
              'Content-Type': 'application/json',
            },
          });
        } catch (fetchError) {
          // Skip API fetch and continue without user data
          return;
        }

        if (response.ok) {
          const userData = await response.json();

          if (userData.success && userData.user) {
            setUser(userData.user);

            const rolePermissions = ROLE_PERMISSIONS[userData.user.userType] || [];

            // Use role-based permissions (user.permissions is a different structure)
            setPermissions(rolePermissions);
            localStorage.setItem('user', JSON.stringify(userData.user));
          }
        }
      }
    } catch (error) {
      console.error('Error loading user permissions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const hasPermission = (resource: string, action: string, scope?: string): boolean => {
    if (!user || permissions.length === 0) {
      return false;
    }

    // Super admin has all permissions
    if (user.userType === 'super_admin') {
      return true;
    }

    // Check for wildcard permission
    const wildcardPermission = permissions.find(p =>
      p.resource === '*' && (p.action === 'manage' || p.action === action)
    );
    if (wildcardPermission) {
      return true;
    }

    // Check for specific resource permission
    const resourcePermissions = permissions.filter(p => p.resource === resource);

    if (resourcePermissions.length === 0) {
      return false;
    }

    // Check action permission
    const hasAction = resourcePermissions.some(p =>
      p.action === 'manage' || p.action === action
    );
    if (!hasAction) {
      return false;
    }

    // Check scope if specified
    if (scope) {
      const hasScopePermission = resourcePermissions.some(p =>
        (p.action === 'manage' || p.action === action) &&
        (!p.scope || p.scope === 'all' || p.scope === scope)
      );
      return hasScopePermission;
    }

    return true;
  };

  const canAccess = (resource: string): boolean => {
    return hasPermission(resource, 'read');
  };

  const value: PermissionsContextType = {
    user,
    permissions,
    hasPermission,
    canAccess,
    isLoading,
  };

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
};

// Permission-based component wrapper
interface PermissionGateProps {
  resource: string;
  action: string;
  scope?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  resource,
  action,
  scope,
  fallback = null,
  children
}) => {
  const { hasPermission } = usePermissions();

  if (!hasPermission(resource, action, scope)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

// Hook for permission-based navigation filtering
export const useFilteredNavigation = (navigationItems: any[]) => {
  const { canAccess, user, hasPermission } = usePermissions();

  if (!user) {
    return [];
  }

  // Super admin can see all navigation items
  if (user.userType === 'super_admin') {
    return navigationItems;
  }

  // Filter navigation items based on permissions
  const filtered = navigationItems.filter(item => {
    // Check if item requires admin access
    if (item.adminOnly) {
      // Only super_admin, agency_admin, and company_admin can access admin features
      const adminRoles = ['super_admin', 'agency_admin', 'company_admin'];
      return adminRoles.includes(user.userType);
    }

    // Extract resource from href (handle nested paths)
    let resource = item.href.split('/').pop() || 'dashboard';

    // Handle special cases for resource mapping
    if (resource === 'kpis') resource = 'kpis';
    if (resource === 'analytics') resource = 'analytics';
    if (resource === 'admin') resource = 'users'; // Map admin page to users permission

    const hasAccess = canAccess(resource);
    return hasAccess;
  });

  return filtered;
};

// Role-based styling helper
export const getRoleStyles = (role: UserRole) => {
  const styles = {
    super_admin: {
      badge: 'bg-red-100 text-red-800 border-red-200',
      icon: 'text-red-600',
      accent: 'border-l-red-500'
    },
    agency_admin: {
      badge: 'bg-purple-100 text-purple-800 border-purple-200',
      icon: 'text-purple-600',
      accent: 'border-l-purple-500'
    },
    company_admin: {
      badge: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: 'text-blue-600',
      accent: 'border-l-blue-500'
    },
    sales_manager: {
      badge: 'bg-green-100 text-green-800 border-green-200',
      icon: 'text-green-600',
      accent: 'border-l-green-500'
    },
    support_manager: {
      badge: 'bg-orange-100 text-orange-800 border-orange-200',
      icon: 'text-orange-600',
      accent: 'border-l-orange-500'
    },
    marketing_manager: {
      badge: 'bg-pink-100 text-pink-800 border-pink-200',
      icon: 'text-pink-600',
      accent: 'border-l-pink-500'
    },
    sales_rep: {
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      icon: 'text-emerald-600',
      accent: 'border-l-emerald-500'
    },
    support_agent: {
      badge: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      icon: 'text-yellow-600',
      accent: 'border-l-yellow-500'
    },
    customer: {
      badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      icon: 'text-indigo-600',
      accent: 'border-l-indigo-500'
    },
    viewer: {
      badge: 'bg-gray-100 text-gray-800 border-gray-200',
      icon: 'text-gray-600',
      accent: 'border-l-gray-500'
    }
  };

  return styles[role] || styles.viewer;
};