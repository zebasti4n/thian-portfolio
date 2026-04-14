'use client'

import { useEffect, useState } from 'react'
import { Loader2, Palette, RotateCcw, Save, Upload } from 'lucide-react'
import { toast } from 'react-hot-toast'

import DashboardLayout from '@/components/DashboardLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  DEFAULT_GLOBAL_BRANDING,
  isHexColor,
  normalizeBranding,
  type GlobalBranding,
} from '@/lib/branding'

const EMPTY_ERRORS = {
  appName: '',
  primaryColor: '',
  secondaryColor: '',
  tertiaryColor: '',
}

type FormErrors = typeof EMPTY_ERRORS
type ColorField = {
  key: 'primaryColor' | 'secondaryColor' | 'tertiaryColor'
  label: string
}
type ColorDrafts = Record<ColorField['key'], string>

const COLOR_FIELDS: ColorField[] = [
  { key: 'primaryColor', label: 'Color primario' },
  { key: 'secondaryColor', label: 'Color secundario' },
  { key: 'tertiaryColor', label: 'Color terciario' },
]

function getColorDrafts(branding: Pick<GlobalBranding, ColorField['key']>): ColorDrafts {
  return {
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    tertiaryColor: branding.tertiaryColor,
  }
}

function validateBranding(branding: GlobalBranding) {
  const errors: FormErrors = { ...EMPTY_ERRORS }

  if (branding.appName.trim().length < 2 || branding.appName.trim().length > 80) {
    errors.appName = 'Usa un nombre entre 2 y 80 caracteres.'
  }

  if (!isHexColor(branding.primaryColor)) {
    errors.primaryColor = 'Ingresa un color hexadecimal valido.'
  }

  if (!isHexColor(branding.secondaryColor)) {
    errors.secondaryColor = 'Ingresa un color hexadecimal valido.'
  }

  if (!isHexColor(branding.tertiaryColor)) {
    errors.tertiaryColor = 'Ingresa un color hexadecimal valido.'
  }

  return errors
}

function hasErrors(errors: FormErrors) {
  return Object.values(errors).some(Boolean)
}

export default function BrandingConfigurationPage() {
  const [branding, setBranding] = useState<GlobalBranding>(DEFAULT_GLOBAL_BRANDING)
  const [colorDrafts, setColorDrafts] = useState<ColorDrafts>(getColorDrafts(DEFAULT_GLOBAL_BRANDING))
  const [lastValidColors, setLastValidColors] = useState<ColorDrafts>(getColorDrafts(DEFAULT_GLOBAL_BRANDING))
  const [errors, setErrors] = useState<FormErrors>(EMPTY_ERRORS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    let active = true

    ;(async () => {
      try {
        const response = await fetch('/api/admin/system-branding')
        const data = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(data?.error || 'No fue posible cargar la configuracion.')
        }

        if (active) {
          const nextBranding = normalizeBranding(data)
          setBranding(nextBranding)
          setColorDrafts(getColorDrafts(nextBranding))
          setLastValidColors(getColorDrafts(nextBranding))
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'No fue posible cargar la configuracion.')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [])

  function updateField<K extends keyof GlobalBranding>(key: K, value: GlobalBranding[K]) {
    const nextBranding = { ...branding, [key]: value }
    setBranding(nextBranding)

    if (key === 'appName') {
      setErrors((current) => ({
        ...current,
        appName:
          typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 80
            ? ''
            : current.appName,
      }))
    }
  }

  function updateColorDraft(key: ColorField['key'], value: string) {
    const nextValue = value.toUpperCase()

    setColorDrafts((current) => ({
      ...current,
      [key]: nextValue,
    }))

    if (isHexColor(nextValue)) {
      setBranding((current) => ({
        ...current,
        [key]: nextValue,
      }))
      setLastValidColors((current) => ({
        ...current,
        [key]: nextValue,
      }))
      setErrors((current) => ({
        ...current,
        [key]: '',
      }))
    }
  }

  function handleColorBlur(key: ColorField['key']) {
    const value = colorDrafts[key].trim().toUpperCase()

    if (isHexColor(value)) {
      setColorDrafts((current) => ({
        ...current,
        [key]: value,
      }))
      setBranding((current) => ({
        ...current,
        [key]: value,
      }))
      setLastValidColors((current) => ({
        ...current,
        [key]: value,
      }))
      setErrors((current) => ({
        ...current,
        [key]: '',
      }))
      return
    }

    setErrors((current) => ({
      ...current,
      [key]: 'Ingresa un color hexadecimal valido.',
    }))
  }

  function resetColorField(key: ColorField['key']) {
    const defaultValue = DEFAULT_GLOBAL_BRANDING[key]
    setBranding((current) => ({
      ...current,
      [key]: defaultValue,
    }))
    setColorDrafts((current) => ({
      ...current,
      [key]: defaultValue,
    }))
    setLastValidColors((current) => ({
      ...current,
      [key]: defaultValue,
    }))
    setErrors((current) => ({
      ...current,
      [key]: '',
    }))
  }

  function getCurrentBranding() {
    return {
      ...branding,
      primaryColor: colorDrafts.primaryColor.trim().toUpperCase(),
      secondaryColor: colorDrafts.secondaryColor.trim().toUpperCase(),
      tertiaryColor: colorDrafts.tertiaryColor.trim().toUpperCase(),
    }
  }

  async function handleSave() {
    const nextBranding = getCurrentBranding()
    const nextErrors = validateBranding(nextBranding)
    setErrors(nextErrors)

    if (hasErrors(nextErrors)) {
      toast.error('Corrige los campos marcados antes de guardar.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch('/api/admin/system-branding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextBranding),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(data?.error || 'No fue posible guardar la configuracion.')
      }

      const savedBranding = normalizeBranding(data)
      setBranding(savedBranding)
      setColorDrafts(getColorDrafts(savedBranding))
      setLastValidColors(getColorDrafts(savedBranding))
      toast.success('Configuracion global actualizada.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No fue posible guardar la configuracion.')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogoUpload(file: File) {
    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/admin/system-branding/logo', {
        method: 'POST',
        body: formData,
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(data?.error || 'No fue posible subir el logo.')
      }

      if (!data?.logoUrl) {
        throw new Error('La subida no devolvio un logo valido.')
      }

      updateField('logoUrl', data.logoUrl)
      toast.success('Logo listo para guardar.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No fue posible subir el logo.')
    } finally {
      setUploading(false)
    }
  }

  function handleReset() {
    setBranding(DEFAULT_GLOBAL_BRANDING)
    setColorDrafts(getColorDrafts(DEFAULT_GLOBAL_BRANDING))
    setLastValidColors(getColorDrafts(DEFAULT_GLOBAL_BRANDING))
    setErrors(EMPTY_ERRORS)
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Administration</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground">Configuration</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Ajusta la identidad global del portal. Los cambios se reflejan en el dashboard, admin-monitor, login, analitica, paginas publicas y metadata.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={handleReset} disabled={saving || uploading || loading}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Restaurar base
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving || uploading || loading}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Guardar configuracion
            </Button>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_360px]">
          <Card className="rounded-[2rem] border-border shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Palette className="h-5 w-5 text-primary" />
                Identidad global
              </CardTitle>
              <CardDescription>
                Define el nombre visible de la app, el logo y la paleta principal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="app-name">Nombre de la app</Label>
                <Input
                  id="app-name"
                  value={branding.appName}
                  onChange={(event) => updateField('appName', event.target.value)}
                  placeholder="Nombre de la aplicacion"
                />
                {errors.appName ? <p className="text-sm text-red-600">{errors.appName}</p> : null}
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {COLOR_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor={field.key}>{field.label}</Label>
                      <button
                        type="button"
                        onClick={() => resetColorField(field.key)}
                        className="text-xs font-medium text-muted-foreground transition hover:text-foreground"
                      >
                        Restaurar
                      </button>
                    </div>
                    <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/50 p-3">
                      <label
                        htmlFor={`${field.key}-picker`}
                        className="relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-white shadow-sm"
                        style={{ backgroundColor: lastValidColors[field.key] }}
                      >
                        <input
                          id={`${field.key}-picker`}
                          type="color"
                          value={lastValidColors[field.key]}
                          className="absolute inset-0 cursor-pointer opacity-0"
                          onChange={(event) => updateColorDraft(field.key, event.target.value)}
                          aria-label={`Selector de ${field.label.toLowerCase()}`}
                        />
                      </label>
                      <Input
                        id={field.key}
                        value={colorDrafts[field.key]}
                        onChange={(event) => updateColorDraft(field.key, event.target.value)}
                        onBlur={() => handleColorBlur(field.key)}
                        placeholder="#000000"
                      />
                    </div>
                    {errors[field.key] ? <p className="text-sm text-red-600">{errors[field.key]}</p> : null}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="logo-upload">Logo</Label>
                    <p className="text-sm text-muted-foreground">PNG, JPG o WEBP. Recomendado: fondo transparente.</p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:bg-accent/60">
                    {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Subir logo
                    <input
                      id="logo-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={uploading || saving}
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        handleLogoUpload(file)
                        event.target.value = ''
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-4 rounded-[1.75rem] border border-border bg-card p-5">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-border bg-background">
                    <img
                      src={branding.logoUrl}
                      alt={branding.appName}
                      className="max-h-14 w-auto object-contain"
                      onError={(event) => {
                        event.currentTarget.src = DEFAULT_GLOBAL_BRANDING.logoUrl
                      }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{branding.appName}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{branding.logoUrl}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[2rem] border-border shadow-lg">
            <CardHeader>
              <CardTitle className="text-foreground">Vista previa</CardTitle>
              <CardDescription>
                Una referencia rapida del contrato visual que ahora comparten las superficies principales del producto.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-[1.75rem] border p-5 brand-shadow-soft" style={{ backgroundColor: 'var(--brand-canvas)', borderColor: `${branding.secondaryColor}22` }}>
                <div className="flex items-center gap-3">
                  <div className="brand-icon-chip-soft flex h-12 w-12 items-center justify-center rounded-xl">
                    <img
                      src={branding.logoUrl}
                      alt={branding.appName}
                      className="max-h-8 w-auto object-contain"
                      onError={(event) => {
                        event.currentTarget.src = DEFAULT_GLOBAL_BRANDING.logoUrl
                      }}
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: branding.primaryColor }}>
                      Client Portal
                    </p>
                    <p className="text-xl font-black tracking-tight" style={{ color: branding.secondaryColor }}>
                      {branding.appName}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-3">
                  <div className="rounded-2xl px-4 py-3 text-sm font-semibold text-white brand-shadow-soft" style={{ backgroundColor: branding.primaryColor }}>
                    Primary action
                  </div>
                  <div className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: branding.tertiaryColor, color: branding.secondaryColor }}>
                    Tertiary panel
                  </div>
                  <div className="rounded-2xl border px-4 py-3 text-sm font-semibold brand-shadow-soft" style={{ borderColor: `${branding.secondaryColor}22`, color: branding.secondaryColor }}>
                    Secondary anchor
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[branding.primaryColor, branding.secondaryColor, branding.tertiaryColor].map((color) => (
                  <div key={color} className="space-y-2 rounded-2xl border border-border bg-card p-3 text-center">
                    <div className="h-14 rounded-xl border border-white brand-shadow-soft" style={{ backgroundColor: color }} />
                    <p className="text-xs font-semibold text-muted-foreground">{color}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {loading ? (
          <Card className="rounded-[2rem] border-border">
            <CardContent className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando configuracion global...
            </CardContent>
          </Card>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
