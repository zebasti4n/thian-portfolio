import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'

const WINDOWS_CHROME_PATHS = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    `${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`,
].filter(Boolean)

async function resolveChromeExecutablePath() {
    if (process.env.MONTHLY_REPORT_PDF_CHROME_EXECUTABLE_PATH) {
        return process.env.MONTHLY_REPORT_PDF_CHROME_EXECUTABLE_PATH
    }

    if (process.platform === 'win32') {
        const fs = await import('node:fs/promises')
        for (const candidate of WINDOWS_CHROME_PATHS) {
            try {
                await fs.access(candidate)
                return candidate
            } catch {
                // continue trying known local Chrome paths
            }
        }
    }

    return chromium.executablePath()
}

export async function renderMonthlyReportPdfBuffer(html: string) {
    const executablePath = await resolveChromeExecutablePath()
    if (!executablePath) {
        throw new Error('No Chrome executable was found to generate the monthly report PDF.')
    }

    const browser = await puppeteer.launch({
        executablePath,
        args: [...chromium.args, '--hide-scrollbars', '--font-render-hinting=medium'],
        defaultViewport: chromium.defaultViewport,
        headless: true,
    })

    try {
        const page = await browser.newPage()
        await page.setContent(html, { waitUntil: 'networkidle0' })
        await page.emulateMediaType('print')

        const pdf = await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: {
                top: '12mm',
                right: '10mm',
                bottom: '12mm',
                left: '10mm',
            },
        })

        return Buffer.from(pdf)
    } finally {
        await browser.close()
    }
}
