import { dirname } from 'path'
import { fileURLToPath } from 'url'
import createNextIntlPlugin from 'next-intl/plugin'

const __dirname = dirname(fileURLToPath(import.meta.url))

const withNextIntl = createNextIntlPlugin('./src/i18n.ts')

/**
 * En Next, next.config.* corre ANTES de que cargue .env en dev.
 * Por eso NO podemos reventar aquí por una env que aún no existe.
 */
const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN ||
  (process.env.NODE_ENV === 'production'
    ? '' // en prod SI debería venir seteada (docker/env)
    : 'http://localhost:3000') // fallback para dev local

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },

  output: 'standalone',
  outputFileTracingRoot: __dirname,

  /**
   * Si tu app usa NEXT_PUBLIC_API_ORIGIN en el cliente,
   * lo inyectamos aquí para que exista siempre en dev.
   */
  env: {
    NEXT_PUBLIC_API_ORIGIN: API_ORIGIN,
  },
}

export default withNextIntl(nextConfig)