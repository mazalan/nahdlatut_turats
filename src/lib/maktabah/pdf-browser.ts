import 'server-only';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CANDIDATE_CHROME_PATHS: readonly string[] = [
  process.env.CHROME_EXECUTABLE_PATH ?? '',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
];

export function resolveChromeExecutablePath(): string | null {
  for (const candidate of CANDIDATE_CHROME_PATHS) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function renderHtmlToA4PdfBuffer(input: {
  html: string;
  headerTemplate: string;
  footerTemplate: string;
}): Promise<Buffer> {
  const executablePath = resolveChromeExecutablePath();
  if (!executablePath) {
    throw new Error('CHROME_NOT_FOUND');
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--font-render-hinting=none',
    ],
  });

  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(30_000);
    await page.setContent(input.html, { waitUntil: 'load', timeout: 25_000 }).catch(() => {
      // Fallback cleanly when Google Fonts CDN is unreachable offline.
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const pdfBytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: input.headerTemplate,
      footerTemplate: input.footerTemplate,
      margin: {
        top: '22mm',
        right: '18mm',
        bottom: '20mm',
        left: '18mm',
      },
    });

    return Buffer.from(pdfBytes);
  } finally {
    await browser.close();
  }
}
