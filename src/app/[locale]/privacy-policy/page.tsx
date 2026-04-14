import BrandInfoPage from "@/components/BrandInfoPage"
import { getGlobalBranding } from "@/lib/server/system-branding"

export default async function PrivacyPolicyPage({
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
      title="Privacy Policy"
      subtitle={`This Privacy Policy explains how information is handled in ${appName}, a digital product created by MT Agencia for client access, reporting, and operational visibility.`}
      effectiveLabel="Effective January 1, 2026"
      links={[
        { label: "About Us", href: `${prefix}/about-us` },
        { label: "Privacy Policy", href: `${prefix}/privacy-policy` },
        { label: "Terms of Service", href: `${prefix}/terms-of-service` },
        { label: "Login", href: `${prefix}/login` },
      ]}
      sections={[
        {
          id: "who-we-are",
          title: "Who we are",
          paragraphs: [
            `${appName} is a client-facing digital product created by MT Agencia.`,
            "This policy applies to the portal, related workflows, and the information processed to support reporting, access, and operational coordination.",
          ],
        },
        {
          id: "scope",
          title: "Who this applies to",
          bullets: [
            "Registered account holders who access the client portal.",
            "Clients receiving managed services supported through the platform.",
            "People who submit contact information or service inquiries to the business.",
          ],
        },
        {
          id: "information",
          title: "Information we collect",
          bullets: [
            "Contact and account information such as name, business email, phone number, company name, and credentials.",
            "Usage and session data required to support secure access and product operations.",
            "Business and campaign-related information that clients provide during onboarding or service delivery.",
            "Authorized data from connected third-party marketing platforms when clients explicitly grant access.",
          ],
        },
        {
          id: "usage",
          title: "How we use information",
          bullets: [
            `To provide account access and manage ${appName} functionality.`,
            "To support marketing reporting, KPI tracking, and campaign analysis.",
            "To operate integrations, client delivery workflows, and support processes.",
            "To communicate about service updates, account activity, and operational issues.",
            "To maintain security, compliance, and platform reliability.",
          ],
        },
        {
          id: "sharing",
          title: "Sharing and retention",
          paragraphs: [
            "We do not sell personal information. Data may be shared only with trusted service providers, authorized account users, or when required by law.",
            "We retain information only as long as needed to provide services, satisfy operational or legal requirements, and support legitimate business obligations.",
          ],
        },
        {
          id: "rights",
          title: "Your rights",
          bullets: [
            "Request access to the personal information we hold about you.",
            "Request corrections to inaccurate or incomplete records.",
            "Request deletion of account-related information when legally permitted.",
            "Disconnect authorized third-party platform connections and request deletion of associated data.",
          ],
        },
        {
          id: "contact",
          title: "Contact us",
          paragraphs: [
            "For privacy questions or requests, contact Diego Gomez at diego.gomez@mtagencia.co.",
            "MT Agencia, Bogota, Colombia. Phone: +57 318 2529040.",
          ],
        },
      ]}
    />
  )
}
