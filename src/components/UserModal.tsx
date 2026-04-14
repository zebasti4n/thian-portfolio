'use client'

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { X, AlertCircle, Loader2, User, Mail, Lock, Building, Shield } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';

// User form schema
const userSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.string().min(1, 'Role is required'),
  company: z.string().optional(),
});

type UserFormData = z.infer<typeof userSchema>;

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: UserFormData) => Promise<void>;
}

// Form field component
interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

const FormField: React.FC<FormFieldProps> = ({ label, error, required, icon, children }) => (
  <div className="space-y-2">
    <Label className={cn("flex items-center gap-2 text-sm font-medium text-foreground", required && "after:content-['*'] after:ml-1 after:text-red-500")}>
      {icon && <span className="text-primary">{icon}</span>}
      {label}
    </Label>
    {children}
    {error && (
      <div className="flex items-center space-x-1 text-red-600 text-sm">
        <AlertCircle className="h-4 w-4" />
        <span>{error}</span>
      </div>
    )}
  </div>
);

interface InternalRole {
  id: string;
  name: string;
  description?: string;
}

export default function UserModal({ isOpen, onClose, onSubmit }: UserModalProps) {
  const t = useTranslations('userModal');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [roles, setRoles] = useState<InternalRole[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: '',
      company: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      fetchRoles();
      reset({
        name: '',
        email: '',
        password: '',
        role: '',
        company: '',
      });
    }
  }, [isOpen, reset]);

  const fetchRoles = async () => {
    setLoadingRoles(true);
    try {
      const res = await fetch('/api/admin/roles/internal');
      if (res.ok) {
        const data = await res.json();
        setRoles(data || []);
      }
    } catch (error) {
      console.error('Error fetching roles:', error);
      toast.error('Error loading roles');
    } finally {
      setLoadingRoles(false);
    }
  };

  const handleFormSubmit = async (data: UserFormData) => {
    try {
      setIsSubmitting(true);
      await onSubmit(data); // Sending the internal role name/ID
      toast.success(t('messages.success'));
      onClose();
      reset();
    } catch (error) {
      console.error('Form submission error:', error);
      toast.error(t('messages.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto animate-in fade-in duration-200">
      <div className="flex items-center justify-center min-h-screen px-4 py-6">
        {/* Background overlay with blur */}
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal */}
        <div className="brand-surface relative w-full max-w-2xl rounded-xl shadow-2xl transform transition-all animate-in zoom-in-95 duration-200">
          {/* Header with gradient - blue theme for admin */}
          <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4">
            <div>
              <h3 className="text-xl font-bold text-foreground">{t('title')}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t('subtitle')}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 hover:bg-white/80 rounded-full h-8 w-8 p-0"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Scrollable content */}
          <div className="max-h-[calc(100vh-200px)] overflow-y-auto px-6 py-6">
            {/* Form */}
            <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
              <FormField label={t('fields.fullName')} required error={errors.name ? t('validation.nameRequired') : undefined} icon={<User className="h-4 w-4" />}>
                <Input
                  {...register('name')}
                  placeholder={t('fields.fullNamePlaceholder')}
                  className={cn(errors.name && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                />
              </FormField>

              <FormField label={t('fields.email')} required error={errors.email ? t('validation.invalidEmail') : undefined} icon={<Mail className="h-4 w-4" />}>
                <Input
                  {...register('email')}
                  type="email"
                  placeholder={t('fields.emailPlaceholder')}
                  className={cn(errors.email && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                />
              </FormField>

              <FormField label={t('fields.password')} required error={errors.password ? t('validation.passwordMinLength') : undefined} icon={<Lock className="h-4 w-4" />}>
                <Input
                  {...register('password')}
                  type="password"
                  placeholder={t('fields.passwordPlaceholder')}
                  className={cn(errors.password && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('fields.passwordHint')}
                  </p>
              </FormField>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label={t('fields.role')} required error={errors.role?.message} icon={<Shield className="h-4 w-4" />}>
                  {loadingRoles ? (
                    <div className="flex items-center space-x-2 px-1 py-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading roles...</span>
                    </div>
                  ) : (
                    <select
                      {...register('role')}
                      className={cn(
                        "w-full rounded-md border border-border bg-card px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30",
                        errors.role && "border-red-300 focus:ring-red-500 focus:border-red-500"
                      )}
                    >
                      <option value="">{t('roles.selectRole') || 'Select a role'}</option>
                      {roles.map((role) => (
                        <option key={role.id} value={role.name}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  )}
                </FormField>

                <FormField label={t('fields.company')} error={errors.company?.message} icon={<Building className="h-4 w-4" />}>
                  <Input
                    {...register('company')}
                    placeholder={t('fields.companyPlaceholder')}
                    className={cn(errors.company && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('fields.companyHint')}
                  </p>
                </FormField>
              </div>

              {/* Role description link/info */}
              <div className="rounded-lg border p-4" style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, white)', borderColor: 'color-mix(in srgb, var(--brand-secondary) 14%, white)' }}>
                <h4 className="mb-2 text-sm font-semibold text-foreground">{t('permissions.title')}</h4>
                <p className="text-xs text-muted-foreground">
                  {t('permissions.dynamicDescription') || "Roles are now managed dynamically. Check the Role & Components matrix for permission details."}
                </p>
              </div>

              {/* Submit buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-6"
                >
                  {t('buttons.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 text-white shadow-md"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {t('buttons.create')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
