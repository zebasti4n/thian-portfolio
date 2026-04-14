import BrandInfoPage from "@/components/BrandInfoPage"
import { getGlobalBranding } from "@/lib/server/system-branding"

export default async function AboutUsPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const prefix = `/${locale}`
  const { appName } = await getGlobalBranding()

  return (
    <BrandInfoPage
      locale={locale}
      badge={`About ${appName}`}
      title={`${appName} by MT Agencia`}
      subtitle={`${appName} is a digital product created by MT Agencia to centralize reporting, campaign visibility, integrations, and client operations in one place.`}
      effectiveLabel="Updated February 2026"
      links={[
        { label: "About Us", href: `${prefix}/about-us` },
        { label: "Privacy Policy", href: `${prefix}/privacy-policy` },
        { label: "Terms of Service", href: `${prefix}/terms-of-service` },
        { label: "Login", href: `${prefix}/login` },
      ]}
      sections={[
        {
          id: "overview",
          title: "Who we are",
          paragraphs: [
            `${appName} is a client platform created by MT Agencia to support digital operations, reporting, and performance visibility for managed accounts.`,
            "The platform is built to help clients review progress, understand results, and coordinate workstreams from one centralized environment.",
          ],
        },
        {
          id: "mission",
          title: "Our mission",
          paragraphs: [
            `Our mission is to make growth measurable, visible, and operationally clear. ${appName} supports that by turning scattered activity into a structured client experience.`,
            "MT Agencia uses the platform to connect execution, analytics, and communication into one product environment.",
          ],
        },
        {
          id: "services",
          title: "What the platform supports",
          bullets: [
            "Campaign reporting and performance visibility across channels.",
            "KPI tracking, dashboards, and operational summaries for client accounts.",
            "Integration workflows connected to marketing and analytics platforms.",
            "Shared access to updates, insights, and client-facing coordination.",
            "A structured portal experience used in MT Agencia service delivery.",
          ],
        },
        {
          id: "methodology",
          title: "Product approach",
          bullets: [
            "Designed around visibility, accountability, and measurable outcomes.",
            "Built to help clients understand work in progress and performance trends.",
            "Focused on practical reporting, operational access, and decision support.",
          ],
        },
        {
          id: "platform",
          title: "Relationship with MT Agencia",
          paragraphs: [
            `${appName} is a product created by MT Agencia and used as part of its client-facing operating environment.`,
            "The domain and portal experience are intended to support MT Agencia clients through a dedicated workspace centered on analytics, visibility, and service coordination.",
          ],
        },
        {
          id: "contact",
          title: "Contact information",
          paragraphs: [
            "MT Agencia, Bogota, Colombia.",
            "Contact: Diego Gomez.",
            "Email: diego.gomez@mtagencia.co. Phone: +57 318 2529040.",
          ],
        },
      ]}
    />
  )
}
