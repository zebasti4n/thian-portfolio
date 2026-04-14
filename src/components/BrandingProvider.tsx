'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { GlobalBranding } from '@/lib/branding'

const BrandingContext = createContext<GlobalBranding | null>(null)

type BrandingProviderProps = {
  branding: GlobalBranding
  children: ReactNode
}

export function BrandingProvider({ branding, children }: BrandingProviderProps) {
  return (
    <BrandingContext.Provider value={branding}>
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding() {
  const branding = useContext(BrandingContext)

  if (!branding) {
    throw new Error('useBranding must be used within BrandingProvider')
  }

  return branding
}
