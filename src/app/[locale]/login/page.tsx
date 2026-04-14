"use client"

import React, { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useLocale } from "next-intl"
import { ArrowUpRight } from "lucide-react"
import { useBranding } from "@/components/BrandingProvider"
import { DEFAULT_GLOBAL_BRANDING } from "@/lib/branding"

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "")

function apiUrl(path: string) {
  if (!path.startsWith("/")) path = `/${path}`
  return API_BASE ? `${API_BASE}${path}` : path
}

export default function LoginPage() {
  const locale = useLocale()
  const branding = useBranding()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()
  const appName = branding.appName || DEFAULT_GLOBAL_BRANDING.appName
  const logoUrl = branding.logoUrl || DEFAULT_GLOBAL_BRANDING.logoUrl

  const brandContent = {
    badge: appName,
    heading: `Access the ${appName} Dashboard`,
    slogan: "Growth is no accident. We engineer it.",
    description:
      "Sign in to manage campaigns, reporting, integrations, and performance insights in one place.",
    quickLinks: [
      { label: "About Us", href: `/${locale}/about-us` },
      { label: "Privacy Policy", href: `/${locale}/privacy-policy` },
      { label: "Terms of Service", href: `/${locale}/terms-of-service` },
    ],
    formIntro: "Client Login",
    formDescription: "Enter your credentials to continue to your workspace.",
    helper: `${appName} workspace access. Legal and company links are available below.`,
  }

  const uiText = {
    title: "Sign In",
    email: "Email",
    emailPlaceholder: "Enter your email",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    forgotPassword: "Forgot your password?",
    submit: "Sign In",
    submitting: "Signing in...",
    loginFailed: "Login failed",
    sessionValidation: "Could not validate session",
    connectionError: "Connection error with server",
  }

  async function cleanupAuthCookies() {
    try {
      const cleanupUrl = apiUrl("/api/auth/cleanup")
      await fetch(cleanupUrl, { method: "POST", credentials: "include" })
    } catch {
      // silencio a propósito
    }
  }

  async function fetchMeOnce() {
    const meUrl = apiUrl("/api/auth/me")
    const meRes = await fetch(meUrl, { credentials: "include" })
    const meContentType = meRes.headers.get("content-type") || ""
    const meData = meContentType.includes("application/json") ? await meRes.json() : {}
    return { meRes, meData }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      // ✅ antes de login: limpia cookies sb-* pegadas (sin afectar UI)
      await cleanupAuthCookies()

      const loginUrl = apiUrl("/api/auth/login")

      console.log("[Login] origin:", typeof window !== "undefined" ? window.location.origin : "server")
      console.log("[Login] API_BASE:", API_BASE || "(vacío -> relativo)")
      console.log("[Login] loginUrl:", loginUrl)

      const res = await fetch(loginUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      })

      const contentType = res.headers.get("content-type") || ""
      const data = contentType.includes("application/json") ? await res.json() : {}

      console.log("[Login] status:", res.status, "data:", data)

      if (!res.ok || !data?.success) {
        setError(data?.error || `${uiText.loginFailed} (${res.status})`)
        return
      }

      // ✅ intenta /me
      let { meRes, meData } = await fetchMeOnce()

      console.log("[Login] me status:", meRes.status, "meData:", meData)

      // ✅ si /me falla, limpia cookies y reintenta 1 vez
      if (!meRes.ok || !meData?.success) {
        await cleanupAuthCookies()
          ; ({ meRes, meData } = await fetchMeOnce())

        console.log("[Login] me retry status:", meRes.status, "meData:", meData)

        if (!meRes.ok || !meData?.success) {
          setError(meData?.error || `${uiText.sessionValidation} (${meRes.status}).`)
          return
        }
      }

      window.localStorage.setItem("auth_user", JSON.stringify(meData.user))
      router.push("/dashboard")
    } catch (err) {
      console.error("Login error:", err)
      setError(uiText.connectionError)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden border-b border-border px-6 py-10 sm:px-10 lg:border-b-0 lg:border-r lg:border-r-border lg:px-14 lg:py-14">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at top right, color-mix(in srgb, var(--brand-tertiary) 58%, white), transparent 32%), linear-gradient(90deg, color-mix(in srgb, var(--brand-primary) 20%, transparent) 0%, color-mix(in srgb, var(--brand-primary) 12%, transparent) 24%, transparent 56%)",
            }}
          />
          <div className="relative z-10 flex h-full flex-col">
            <div className="mb-8 flex items-center gap-3">
              <img
                src={logoUrl}
                alt={appName}
                className="h-12 w-auto object-contain sm:h-14"
                loading="eager"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_GLOBAL_BRANDING.logoUrl
                }}
              />
              <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-foreground">
                {brandContent.badge}
              </span>
            </div>

            <div className="max-w-2xl">
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-primary">
                {brandContent.formIntro}
              </p>
              <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
                {brandContent.heading}
              </h1>
              <p className="mt-4 text-xl font-semibold tracking-tight text-primary sm:text-2xl">
                {brandContent.slogan}
              </p>
              <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
                {brandContent.description}
              </p>
              <p className="mt-3 text-sm font-medium text-primary">
                {appName} is configured globally for this deployment.
              </p>
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              {brandContent.quickLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/80 px-4 py-2 text-sm font-medium text-foreground transition hover:bg-primary/10"
                >
                  {link.label}
                  <ArrowUpRight className="h-4 w-4 text-primary" />
                </a>
              ))}
            </div>

            <div className="mt-auto hidden lg:block">
              <div className="mt-10 h-3 w-48 rounded-full bg-[var(--brand-tertiary)]" />
              <div className="mt-4 h-3 w-32 rounded-full bg-secondary-foreground" />
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-6 py-10 sm:px-10 lg:px-12">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-[470px] rounded-[32px] border border-border bg-card p-8 text-foreground shadow-[0_24px_80px_rgba(43,66,85,0.14)] sm:p-10"
          >
            <div className="mb-8 flex flex-col items-center">
              <img
                src={logoUrl}
                alt={appName}
                className="h-14 w-auto object-contain md:h-16"
                loading="eager"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_GLOBAL_BRANDING.logoUrl
                }}
              />
              <h2 className="mt-6 text-center text-3xl font-semibold tracking-tight text-foreground">
                {uiText.title}
              </h2>
              <p className="mt-3 text-center text-sm leading-6 text-muted-foreground">
                {brandContent.formDescription}
              </p>
            </div>

            <label className="block text-sm font-medium text-foreground">{uiText.email}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 mb-4 w-full rounded-2xl border border-input bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/15"
              placeholder={uiText.emailPlaceholder}
              required
              autoComplete="username"
            />

            <label className="block text-sm font-medium text-foreground">{uiText.password}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 mb-2 w-full rounded-2xl border border-input bg-background px-4 py-3 text-foreground outline-none transition focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/15"
              placeholder={uiText.passwordPlaceholder}
              required
              autoComplete="current-password"
            />

            <div className="mb-4 text-right">
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-primary transition hover:text-foreground"
              >
                {uiText.forgotPassword}
              </Link>
            </div>

            {error && (
              <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 ${loading ? "cursor-not-allowed opacity-70" : ""
                }`}
            >
              {loading ? uiText.submitting : uiText.submit}
            </button>

            <p className="mt-5 text-center text-xs leading-5 text-muted-foreground">
              {brandContent.helper}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-5 text-xs font-medium text-muted-foreground">
              {brandContent.quickLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="transition hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
