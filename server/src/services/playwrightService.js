import { chromium } from 'playwright';
import { uploadBufferToCloudinary } from './cloudinaryService.js';

/**
 * Execute structured reproduction steps in headless Chromium using Playwright,
 * capturing console errors, failed network requests, and a final screenshot.
 */
export const runPlaywrightReproduction = async ({ targetUrl, steps = [] }) => {
  if (!targetUrl) {
    throw new Error('Target URL is required for automated browser reproduction');
  }

  const logs = [];
  const consoleErrors = [];
  const failedRequests = [];
  let browser;

  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedRequests.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });

    logs.push(`Navigating to ${targetUrl}`);
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });

    for (const step of steps) {
      const action = (step.action || '').toLowerCase();
      logs.push(`Step ${step.order}: ${step.action} ${step.selector || ''}`.trim());

      if (action === 'click' && step.selector) {
        await page.click(step.selector, { timeout: 8000 });
      } else if (action === 'fill' && step.selector) {
        await page.fill(step.selector, step.value || '', { timeout: 8000 });
      } else if (action === 'wait') {
        await page.waitForTimeout(Number(step.value) || 1000);
      }
    }

    const screenshotBuffer = await page.screenshot({ fullPage: true });
    const uploadedScreenshot = await uploadBufferToCloudinary(
      screenshotBuffer,
      'bug-repro-playwright',
      'playwright-capture.png'
    );

    const reproduced = consoleErrors.length > 0 || failedRequests.length > 0;

    return {
      status: reproduced ? 'reproduced' : 'not_reproduced',
      logs,
      consoleErrors,
      failedRequests,
      screenshot: uploadedScreenshot,
    };
  } catch (error) {
    logs.push(`Reproduction runner error: ${error.message}`);
    return {
      status: 'error',
      logs,
      consoleErrors,
      failedRequests,
      screenshot: null,
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
};
