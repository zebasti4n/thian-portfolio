import type { CSSProperties } from 'react'

export type GlobalBranding = {
  appName: string
  logoUrl: string
  primaryColor: string
  secondaryColor: string
  tertiaryColor: string
}

export const DEFAULT_GLOBAL_BRANDING: GlobalBranding = {
  appName: 'Growth Hub',
  logoUrl: '/images/growth-hub-logo.png',
  primaryColor: '#4B938C',
  secondaryColor: '#2B4255',
  tertiaryColor: '#85D3C4',
}

export const BRAND_CANVAS_COLOR = '#FBF9ED'
const BRAND_DARK_FOREGROUND = DEFAULT_GLOBAL_BRANDING.secondaryColor

export function isHexColor(value: string): boolean {
  return /^#(?:[0-9a-fA-F]{6})$/.test(value)
}

function hexToRgb(color: string): { red: number; green: number; blue: number } {
  const hex = color.replace('#', '')

  return {
    red: parseInt(hex.slice(0, 2), 16),
    green: parseInt(hex.slice(2, 4), 16),
    blue: parseInt(hex.slice(4, 6), 16),
  }
}

function toLinearChannel(channel: number): number {
  const normalized = channel / 255
  return normalized <= 0.03928
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4
}

function getRelativeLuminance(color: string): number {
  const { red, green, blue } = hexToRgb(color)

  return (
    0.2126 * toLinearChannel(red) +
    0.7152 * toLinearChannel(green) +
    0.0722 * toLinearChannel(blue)
  )
}

function getContrastRatio(colorA: string, colorB: string): number {
  const luminanceA = getRelativeLuminance(colorA)
  const luminanceB = getRelativeLuminance(colorB)
  const lighter = Math.max(luminanceA, luminanceB)
  const darker = Math.min(luminanceA, luminanceB)

  return (lighter + 0.05) / (darker + 0.05)
}

function pickReadableForeground(backgroundColor: string): string {
  const lightContrast = getContrastRatio(backgroundColor, BRAND_CANVAS_COLOR)
  const darkContrast = getContrastRatio(backgroundColor, BRAND_DARK_FOREGROUND)

  return darkContrast >= lightContrast ? BRAND_DARK_FOREGROUND : BRAND_CANVAS_COLOR
}

export function normalizeBranding(input?: Partial<GlobalBranding> | null): GlobalBranding {
  const primaryColor = input?.primaryColor || ''
  const secondaryColor = input?.secondaryColor || ''
  const tertiaryColor = input?.tertiaryColor || ''

  return {
    appName: input?.appName?.trim() || DEFAULT_GLOBAL_BRANDING.appName,
    logoUrl: input?.logoUrl?.trim() || DEFAULT_GLOBAL_BRANDING.logoUrl,
    primaryColor: isHexColor(primaryColor)
      ? primaryColor
      : DEFAULT_GLOBAL_BRANDING.primaryColor,
    secondaryColor: isHexColor(secondaryColor)
      ? secondaryColor
      : DEFAULT_GLOBAL_BRANDING.secondaryColor,
    tertiaryColor: isHexColor(tertiaryColor)
      ? tertiaryColor
      : DEFAULT_GLOBAL_BRANDING.tertiaryColor,
  }
}

export function getBrandingCssVariables(branding: GlobalBranding): CSSProperties {
  const primaryForeground = pickReadableForeground(branding.primaryColor)
  const secondaryForeground = pickReadableForeground(branding.secondaryColor)
  const tertiaryForeground = pickReadableForeground(branding.tertiaryColor)

  return {
    '--brand-primary': branding.primaryColor,
    '--brand-secondary': branding.secondaryColor,
    '--brand-tertiary': branding.tertiaryColor,
    '--brand-canvas': BRAND_CANVAS_COLOR,
    '--brand-primary-foreground': primaryForeground,
    '--brand-secondary-foreground': secondaryForeground,
    '--brand-tertiary-foreground': tertiaryForeground,
    '--brand-anchor-foreground': secondaryForeground,
    '--primary-foreground': primaryForeground,
    '--sidebar-primary-foreground': primaryForeground,
  }
}
