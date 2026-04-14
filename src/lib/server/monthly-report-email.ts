import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'

type MonthlyReportEmailPayload = Record<string, unknown> & {
    client?: Record<string, unknown>
    report_period?: Record<string, unknown>
    report_month?: string
    recipients?: Array<Record<string, unknown>>
    pdf_base64?: string
    pdf_filename?: string
}

function escapeHtml(value: unknown) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

function buildMonthlyReportEmailHtml(payload: MonthlyReportEmailPayload) {
    const clientName = String(payload.client?.name || payload.client?.company_name || 'Cliente')
    const reportLabel = String(payload.report_period?.label || payload.report_month || 'Mes anterior')

    return `
        <div style="margin:0;padding:32px 16px;background:#eef4fb;">
            <div style="max-width:720px;margin:0 auto;background:#ffffff;border-radius:24px;padding:40px 44px;border:1px solid #dbe5f2;box-shadow:0 20px 55px rgba(15,23,42,.08);">
                <div style="text-align:center;margin-bottom:28px;">
                    <img src="https://zhkksspuyybcxvkksyue.supabase.co/storage/v1/object/public/Recurses/Mt%20agencia/Isologo-Color%20(1).png" alt="MT Agencia" style="width:120px;height:auto;display:block;margin:0 auto;" />
                </div>
                <div style="background:linear-gradient(135deg,#12264a 0%,#183766 48%,#214b88 100%);border-radius:24px;padding:28px 32px;color:#ffffff;margin-bottom:28px;">
                    <div style="font-size:11px;letter-spacing:.22em;text-transform:uppercase;opacity:.8;font-weight:700;margin-bottom:10px;">Informe mensual</div>
                    <h1 style="margin:0;font-size:32px;line-height:38px;font-weight:800;letter-spacing:-.03em;">${escapeHtml(`Informe mensual ${clientName} - ${reportLabel}`)}</h1>
                </div>
                <div style="font-size:16px;line-height:28px;color:#334155;">
                    <p style="margin:0 0 16px 0;">Adjuntamos el informe mensual correspondiente al periodo <strong>${escapeHtml(reportLabel)}</strong>.</p>
                    <p style="margin:0;">En el archivo adjunto encontrarás el detalle completo del desempeño del mes inmediatamente anterior.</p>
                </div>
            </div>
        </div>
    `.trim()
}

export async function sendMonthlyReportViaSes(payload: MonthlyReportEmailPayload) {
    const recipients = Array.isArray(payload.recipients) ? payload.recipients : []
    const toAddresses = recipients
        .map((recipient: Record<string, unknown>) => String(recipient.email || '').trim())
        .filter((email: string) => email.includes('@'))

    if (toAddresses.length === 0) {
        throw new Error('No valid recipients found for SES delivery.')
    }

    const pdfBase64 = String(payload.pdf_base64 || '')
    if (!pdfBase64) {
        throw new Error('Missing pdf_base64 for SES delivery.')
    }

    const fromEmail =
        process.env.MONTHLY_REPORT_FROM_EMAIL ||
        process.env.AWS_SES_FROM_EMAIL ||
        'soporte@mt-agencia.com'

    const region =
        process.env.AWS_REGION ||
        process.env.AWS_DEFAULT_REGION ||
        'us-east-2'

    const client = new SESv2Client({ region })
    const subject = `Informe mensual ${String(payload.client?.name || payload.client?.company_name || 'Cliente')} - ${String(payload.report_period?.label || payload.report_month || 'Mes anterior')}`

    await client.send(new SendEmailCommand({
        FromEmailAddress: fromEmail,
        Destination: {
            ToAddresses: toAddresses,
        },
        Content: {
            Simple: {
                Subject: {
                    Data: subject,
                    Charset: 'UTF-8',
                },
                Body: {
                    Html: {
                        Data: buildMonthlyReportEmailHtml(payload),
                        Charset: 'UTF-8',
                    },
                },
                Attachments: [
                    {
                        FileName: String(payload.pdf_filename || 'informe-mensual.pdf'),
                        ContentDisposition: 'ATTACHMENT',
                        ContentDescription: 'Informe mensual en PDF',
                        ContentTransferEncoding: 'BASE64',
                        ContentType: 'application/pdf',
                        RawContent: Buffer.from(pdfBase64, 'base64'),
                    },
                ],
            },
        },
    }))
}
