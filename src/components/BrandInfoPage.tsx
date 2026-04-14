import Link from "next/link"

import { DEFAULT_GLOBAL_BRANDING } from "@/lib/branding"
import { getGlobalBranding } from "@/lib/server/system-branding"

type PageLink = {
  label: string
  href: string
}

type PageSection = {
  id: string
  title: string
  paragraphs?: string[]
  bullets?: string[]
}

type BrandInfoPageProps = {
  locale: string
  badge: string
  title: string
  subtitle: string
  effectiveLabel?: string
  links: PageLink[]
  sections: PageSection[]
}

export default async function BrandInfoPage({
  locale,
  badge,
  title,
  subtitle,
  effectiveLabel,
  links,
  sections,
}: BrandInfoPageProps) {
  const { appName, logoUrl } = await getGlobalBranding().catch(() => DEFAULT_GLOBAL_BRANDING)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4 sm:px-10">
          <Link href={`/${locale}/login`} className="flex items-center gap-3">
            <img
              src={logoUrl}
              alt={appName}
              className="h-10 w-auto object-contain"
              loading="eager"
              decoding="async"
            />
            <div>
              <p className="text-sm font-semibold tracking-tight text-foreground">{appName}</p>
              <p className="text-xs text-primary">Global deployment branding</p>
            </div>
          </Link>

          <nav className="hidden flex-wrap items-center gap-3 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full border border-primary/20 bg-card/80 px-4 py-2 text-sm font-medium text-foreground transition hover:bg-primary/10"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border px-6 py-16 sm:px-10 lg:px-14">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at top right, color-mix(in srgb, var(--brand-tertiary) 58%, white), transparent 32%), radial-gradient(circle at bottom left, color-mix(in srgb, var(--brand-primary) 26%, white), transparent 30%)",
          }}
        />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
          <img
            src={logoUrl}
            alt={appName}
            className="h-16 w-auto object-contain sm:h-20"
            loading="eager"
            decoding="async"
          />
          <span className="mt-6 inline-flex rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-foreground">
            {badge}
          </span>
          <h1 className="mt-6 max-w-4xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground">
            {subtitle}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
            <span className="rounded-full border border-border bg-card/80 px-4 py-2">
              {appName} product
            </span>
            <span className="rounded-full border border-border bg-card/80 px-4 py-2">
              Brand shell follows global configuration
            </span>
            {effectiveLabel ? (
              <span className="rounded-full border border-border bg-card/80 px-4 py-2">
                {effectiveLabel}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:px-14">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[28px] border border-border bg-card/80 p-6 shadow-[0_12px_40px_rgba(43,66,85,0.06)]">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">On this page</p>
            <div className="mt-4 space-y-2">
              {sections.map((section, index) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-2xl px-3 py-2 text-sm text-muted-foreground transition hover:bg-primary/10 hover:text-foreground"
                >
                  {index + 1}. {section.title}
                </a>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-6">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="rounded-[32px] border border-border bg-card/85 p-7 shadow-[0_18px_60px_rgba(43,66,85,0.05)] sm:p-8"
            >
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                {section.title}
              </h2>
              <div className="mt-4 space-y-4">
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-7 text-muted-foreground sm:text-[15px]">
                    {paragraph}
                  </p>
                ))}
                {section.bullets?.length ? (
                  <ul className="space-y-3 pl-5 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
