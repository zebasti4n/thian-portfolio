'use client'

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { X, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

// Deal form schema
const dealSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title is too long'),
  company_name: z.string().min(1, 'Company name is required').max(255, 'Company name is too long'),
  contact_name: z.string().optional(),
  contact_email: z.string().email('Invalid email').optional().or(z.literal('')),
  value: z.number().min(0, 'Value must be positive'),
  stage: z.enum(['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  probability: z.number().min(0, 'Probability must be at least 0').max(100, 'Probability cannot exceed 100'),
  expected_close_date: z.string().optional(),
  description: z.string().optional(),
});

type DealFormData = z.infer<typeof dealSchema>;

interface DealModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  initialData?: Partial<DealFormData>;
  onSubmit: (data: DealFormData) => Promise<void>;
}

// Form field component
interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

const FormField: React.FC<FormFieldProps> = ({ label, error, required, children }) => (
  <div className="space-y-2">
    <Label className={cn("text-sm font-medium text-gray-700", required && "after:content-['*'] after:text-red-500 after:ml-1")}>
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

export default function DealModal({ isOpen, onClose, title, initialData, onSubmit }: DealModalProps) {
  const t = useTranslations('dealModal');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DealFormData>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      title: '',
      company_name: '',
      contact_name: '',
      contact_email: '',
      value: 0,
      stage: 'lead',
      probability: 0,
      expected_close_date: '',
      description: '',
      ...initialData,
    },
  });

  React.useEffect(() => {
    if (isOpen) {
      reset({
        title: '',
        company_name: '',
        contact_name: '',
        contact_email: '',
        value: 0,
        stage: 'lead',
        probability: 0,
        expected_close_date: '',
        description: '',
        ...initialData,
      });
    }
  }, [isOpen, initialData, reset]);

  const handleFormSubmit = async (data: DealFormData) => {
    try {
      setIsSubmitting(true);
      await onSubmit(data);
      toast.success(initialData ? t('messages.updateSuccess') : t('messages.createSuccess'));
      onClose();
      reset();
    } catch (error) {
      console.error('Form submission error:', error);
      toast.error(initialData ? t('messages.updateError') : t('messages.createError'));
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
        <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl transform transition-all animate-in zoom-in-95 duration-200">
          {/* Header with gradient */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
            <div>
              <h3 className="text-xl font-bold text-gray-900">{title}</h3>
              <p className="text-sm text-gray-600 mt-1">{t('subtitle')}</p>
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label={t('fields.dealTitle')} required error={errors.title?.message}>
                  <Input
                    {...register('title')}
                    placeholder={t('placeholders.dealTitle')}
                    className={cn(errors.title && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>

                <FormField label={t('fields.companyName')} required error={errors.company_name?.message}>
                  <Input
                    {...register('company_name')}
                    placeholder={t('placeholders.companyName')}
                    className={cn(errors.company_name && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label={t('fields.contactName')} error={errors.contact_name?.message}>
                  <Input
                    {...register('contact_name')}
                    placeholder={t('placeholders.contactName')}
                    className={cn(errors.contact_name && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>

                <FormField label={t('fields.contactEmail')} error={errors.contact_email?.message}>
                  <Input
                    {...register('contact_email')}
                    type="email"
                    placeholder={t('placeholders.contactEmail')}
                    className={cn(errors.contact_email && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField label={t('fields.dealValue')} required error={errors.value?.message}>
                  <Input
                    {...register('value', { valueAsNumber: true })}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    className={cn(errors.value && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>

                <FormField label={t('fields.stage')} required error={errors.stage?.message}>
                  <select
                    {...register('stage')}
                    className={cn(
                      "w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500",
                      errors.stage && "border-red-300 focus:ring-red-500 focus:border-red-500"
                    )}
                  >
                    <option value="lead">{t('stages.lead')}</option>
                    <option value="qualified">{t('stages.qualified')}</option>
                    <option value="proposal">{t('stages.proposal')}</option>
                    <option value="negotiation">{t('stages.negotiation')}</option>
                    <option value="won">{t('stages.won')}</option>
                    <option value="lost">{t('stages.lost')}</option>
                  </select>
                </FormField>

                <FormField label={t('fields.probability')} error={errors.probability?.message}>
                  <Input
                    {...register('probability', { valueAsNumber: true })}
                    type="number"
                    min="0"
                    max="100"
                    placeholder="0"
                    className={cn(errors.probability && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                  />
                </FormField>
              </div>

              <FormField label={t('fields.expectedCloseDate')} error={errors.expected_close_date?.message}>
                <Input
                  {...register('expected_close_date')}
                  type="date"
                  className={cn(errors.expected_close_date && "border-red-300 focus:ring-red-500 focus:border-red-500")}
                />
              </FormField>

              <FormField label={t('fields.description')} error={errors.description?.message}>
                <textarea
                  {...register('description')}
                  rows={3}
                  placeholder={t('placeholders.description')}
                  className={cn(
                    "w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none",
                    errors.description && "border-red-300 focus:ring-red-500 focus:border-red-500"
                  )}
                />
              </FormField>

              {/* Submit buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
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
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-6 shadow-md"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {initialData ? t('buttons.update') : t('buttons.create')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}