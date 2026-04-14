import BrandInfoPage from "@/components/BrandInfoPage"
import { getGlobalBranding } from "@/lib/server/system-branding"

export default async function TermsOfServicePage({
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
      badge="Legal"
      title="Terms of Service"
      subtitle={`These Terms govern the use of ${appName}, a digital product created by MT Agencia for client access, reporting, and operational coordination.`}
      effectiveLabel="Effective January 1, 2026"
      links={[
        { label: "About Us", href: `${prefix}/about-us` },
        { label: "Privacy Policy", href: `${prefix}/privacy-policy` },
        { label: "Terms of Service", href: `${prefix}/terms-of-service` },
        { label: "Login", href: `${prefix}/login` },
      ]}
      sections={[
        {
          id: "acceptance",
          title: "Acceptance of terms",
          paragraphs: [
            `By accessing ${appName}, using the client portal, or engaging related services, you agree to these Terms of Service.`,
            "If you are accepting these Terms on behalf of a company, you confirm that you have authority to bind that organization.",
          ],
        },
        {
          id: "services",
          title: "Services covered",
          bullets: [
            `${appName} dashboard access and account-based portal functionality.`,
            "Reporting, analytics, KPI tracking, and operational coordination tools.",
            "Managed service workflows connected to client delivery through MT Agencia.",
            "Authorized third-party platform integrations that support campaign visibility and execution.",
          ],
        },
        {
          id: "accounts",
          title: "Accounts and responsibilities",
          bullets: [
            "You must provide accurate account information and keep it current.",
            "You are responsible for maintaining credential confidentiality and for activity under your account.",
            "Access should be limited to authorized users within your organization.",
          ],
        },
        {
          id: "platform-use",
          title: "Use of the platform",
          bullets: [
            "The platform may only be used for lawful business purposes.",
            "You may not reverse engineer, copy, scrape, or misuse the system, its workflows, or its data outputs.",
            "You are responsible for ensuring that your campaigns, assets, and connected platform usage comply with applicable rules and policies.",
          ],
        },
        {
          id: "billing",
          title: "Billing and commercial terms",
          paragraphs: [
            "Subscription fees, managed-service fees, and any add-ons are governed by the commercial terms applicable to your plan or agreement.",
            "Advertising spend on third-party platforms is separate from platform or service fees unless otherwise specified in writing.",
          ],
        },
        {
          id: "liability",
          title: "Disclaimers and limitation of liability",
          paragraphs: [
            `${appName} and related services are provided on an as-is basis. We do not guarantee uninterrupted availability, error-free operation, or specific business outcomes.`,
            "To the maximum extent permitted by law, liability is limited and excludes indirect, incidental, and consequential damages.",
          ],
        },
        {
          id: "termination",
          title: "Termination",
          paragraphs: [
            "Access may be suspended or terminated if these Terms are materially breached, required payments are not made, or the platform is used in a prohibited way.",
            "Upon termination, portal access may end while data handling continues according to applicable retention and privacy obligations.",
          ],
        },
        {
          id: "contact",
          title: "Contact",
          paragraphs: [
            "Questions about these Terms can be directed to Diego Gomez at diego.gomez@mtagencia.co.",
            "MT Agencia, Bogota, Colombia. Phone: +57 318 2529040.",
          ],
        },
      ]}
    />
  )
}
