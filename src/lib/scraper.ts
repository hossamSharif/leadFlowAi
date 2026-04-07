import { chromium, Page, Browser } from 'playwright';
import { getDB } from './db';
import { ScrapedBusiness } from './types';
import path from 'path';
import fs from 'fs';

// ===========================
// CONFIGURATION
// ===========================
const CONFIG = {
  HEADLESS: true,
  SCROLL_PAUSE: 2000,
  MAX_SCROLLS: 20,
  CARD_DELAY: 2000,
  PAGE_TIMEOUT: 60000,
  CARD_TIMEOUT: 8000,
  DETAIL_TIMEOUT: 3000,
};

// Store active jobs for progress tracking (in-memory + DB)
const activeJobs = new Map<string, { progress: number; total: number; status: string }>();

export function getJobProgress(jobId: string) {
  return activeJobs.get(jobId) || null;
}

// Update progress in both memory and DB
function updateProgress(db: ReturnType<typeof getDB>, jobId: string, progress: number, total: number, status: string) {
  activeJobs.set(jobId, { progress, total, status });
  try {
    db.prepare('UPDATE jobs SET progress = ?, total_results = ?, progress_status = ? WHERE id = ?')
      .run(Math.round(progress), total, status, jobId);
  } catch {
    // Ignore DB progress update errors (column might not exist yet)
  }
}

// Debug screenshot helper
async function debugScreenshot(page: Page, jobId: string, step: string) {
  try {
    const debugDir = path.join(process.cwd(), 'data', 'debug');
    if (!fs.existsSync(debugDir)) fs.mkdirSync(debugDir, { recursive: true });
    const filePath = path.join(debugDir, `${jobId}-${step}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    console.log(`[${jobId}] Debug screenshot: ${step}`);
  } catch (err) {
    console.warn(`[${jobId}] Screenshot failed:`, (err as Error).message);
  }
}

// Debug DOM dump helper - saves DOM info to a text file
async function debugDomDump(page: Page, jobId: string, step: string) {
  try {
    const debugDir = path.join(process.cwd(), 'data', 'debug');
    if (!fs.existsSync(debugDir)) fs.mkdirSync(debugDir, { recursive: true });

    const domInfo = await page.evaluate(() => {
      const info: string[] = [];

      // Count all <a> tags
      const allLinks = document.querySelectorAll('a');
      info.push(`Total <a> tags on page: ${allLinks.length}`);

      // Show first 30 <a> hrefs
      info.push('\n--- First 30 <a> tags ---');
      Array.from(allLinks).slice(0, 30).forEach((a, i) => {
        const href = a.getAttribute('href') || '(none)';
        const ariaLabel = a.getAttribute('aria-label') || '';
        const classes = a.className?.slice(0, 60) || '';
        info.push(`[${i}] href="${href.slice(0, 100)}" aria-label="${ariaLabel.slice(0, 60)}" class="${classes}"`);
      });

      // Check specific selectors
      const selectors = [
        'a[href*="/maps/place/"]',
        'a[href*="maps/place"]',
        'a.hfpxzc',
        'a[aria-label]',
        'div.Nv2PK',
        'div[jsaction*="mouseover"]',
        '[role="feed"]',
        '[role="feed"] > div',
        '.m6QErb.DxyBCb',
        'div.m6QErb div.Nv2PK',
        'a[jsaction]',
        'div[role="article"]',
      ];

      info.push('\n--- Selector counts ---');
      selectors.forEach(sel => {
        try {
          const count = document.querySelectorAll(sel).length;
          info.push(`${sel}: ${count}`);
        } catch {
          info.push(`${sel}: ERROR`);
        }
      });

      // Look for elements with "restaurant" or business-like patterns
      info.push('\n--- <a> tags with aria-label ---');
      const ariaLinks = document.querySelectorAll('a[aria-label]');
      Array.from(ariaLinks).slice(0, 20).forEach((a, i) => {
        const href = a.getAttribute('href') || '(none)';
        const ariaLabel = a.getAttribute('aria-label') || '';
        const classes = a.className?.slice(0, 80) || '';
        info.push(`[${i}] label="${ariaLabel.slice(0, 80)}" href="${href.slice(0, 120)}" class="${classes}"`);
      });

      // Check the left panel structure
      info.push('\n--- Left panel children ---');
      const panel = document.querySelector('.m6QErb');
      if (panel) {
        info.push(`Panel found: class="${panel.className}"`);
        const children = panel.children;
        info.push(`Direct children: ${children.length}`);
        Array.from(children).slice(0, 15).forEach((child, i) => {
          const el = child as HTMLElement;
          info.push(`[${i}] tag=${el.tagName} class="${(el.className || '').slice(0, 80)}" children=${el.children.length}`);
        });
      } else {
        info.push('No .m6QErb panel found');
      }

      return info.join('\n');
    });

    const filePath = path.join(debugDir, `${jobId}-${step}-dom.txt`);
    fs.writeFileSync(filePath, domInfo);
    console.log(`[${jobId}] DOM dump saved: ${step}`);
    console.log(domInfo);
  } catch (err) {
    console.warn(`[${jobId}] DOM dump failed:`, (err as Error).message);
  }
}

// ===========================
// MAIN SCRAPER FUNCTION
// ===========================
export async function scrapeGoogleMaps(
  jobId: string,
  query: string,
  location: string,
  maxLeads: number = 50
): Promise<ScrapedBusiness[]> {
  const db = getDB();
  let browser: Browser | null = null;

  updateProgress(db, jobId, 0, 0, 'starting');

  try {
    db.prepare('UPDATE jobs SET status = ? WHERE id = ?').run('scraping', jobId);
    updateProgress(db, jobId, 0, 0, 'launching browser');

    browser = await chromium.launch({
      headless: CONFIG.HEADLESS,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
      ],
    });

    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
      viewport: { width: 1920, height: 1080 },
      locale: 'en-US',
    });

    const page = await context.newPage();
    page.setDefaultTimeout(CONFIG.PAGE_TIMEOUT);

    // ---- Navigate to Google Maps search ----
    updateProgress(db, jobId, 0, 0, 'navigating to Google Maps');

    const searchQuery = encodeURIComponent(`${query} in ${location}`);
    const url = `https://www.google.com/maps/search/${searchQuery}`;
    console.log(`[${jobId}] Navigating to: ${url}`);

    // Use 'load' to wait for full page load including scripts
    await page.goto(url, {
      waitUntil: 'load',
      timeout: CONFIG.PAGE_TIMEOUT,
    });

    // ---- Handle consent/cookie popups ----
    updateProgress(db, jobId, 2, 0, 'handling popups');
    await page.waitForTimeout(3000);
    await handleConsentPopups(page);

    // ---- Wait for Google Maps to render results ----
    updateProgress(db, jobId, 5, 0, 'waiting for results to load');

    // Poll for content to appear (Google Maps SPA renders asynchronously)
    console.log(`[${jobId}] Waiting for Google Maps content to render...`);
    let contentLoaded = false;
    for (let attempt = 0; attempt < 15; attempt++) {
      await page.waitForTimeout(2000);
      const hasContent = await page.evaluate(() => {
        return document.querySelectorAll('a').length > 5 ||
               document.querySelector('[role="feed"]') !== null ||
               document.querySelector('.m6QErb') !== null;
      });
      if (hasContent) {
        console.log(`[${jobId}] Content rendered after ${(attempt + 1) * 2}s`);
        contentLoaded = true;
        break;
      }
      const linkCount = await page.evaluate(() => document.querySelectorAll('a').length);
      console.log(`[${jobId}] Waiting... attempt ${attempt + 1}/15 (${linkCount} links on page)`);
    }

    if (!contentLoaded) {
      // Check URL - maybe we got redirected to consent page
      const currentUrl = page.url();
      console.log(`[${jobId}] Content not loaded after 30s. Current URL: ${currentUrl}`);
      await debugScreenshot(page, jobId, '00-no-content');

      // Try handling consent again
      await handleConsentPopups(page);
      await page.waitForTimeout(5000);

      // One more check
      const hasContentNow = await page.evaluate(() => {
        return document.querySelectorAll('a').length > 3;
      });
      if (!hasContentNow) {
        // Try reloading the page
        console.log(`[${jobId}] Reloading page...`);
        await page.reload({ waitUntil: 'load', timeout: CONFIG.PAGE_TIMEOUT });
        await page.waitForTimeout(5000);
        await handleConsentPopups(page);
        await page.waitForTimeout(5000);
      }
    }

    // Dump DOM state for diagnostics
    await debugDomDump(page, jobId, '00-after-wait');
    await debugScreenshot(page, jobId, '00-after-wait');

    // Try multiple selectors to find result cards
    // Google Maps uses different DOM structures in different regions/versions
    const CARD_SELECTORS = [
      'a.hfpxzc',                          // Modern Google Maps result link
      'a[href*="/maps/place/"]',            // Classic place link
      'div.Nv2PK',                          // Result card container
      '[role="feed"] > div > div > a',      // Feed-based results
      'a[aria-label][href*="google.com/maps"]', // Aria-labeled map links
    ];

    let cardSelector: string | null = null;
    let resultsContainer: string | null = null;

    // First check for role="feed"
    try {
      await page.waitForSelector('[role="feed"]', { timeout: 8000 });
      resultsContainer = '[role="feed"]';
      console.log(`[${jobId}] Found results in [role="feed"]`);
    } catch {
      console.log(`[${jobId}] No [role="feed"]`);
    }

    // Try each card selector
    for (const sel of CARD_SELECTORS) {
      const count = await page.locator(sel).count();
      console.log(`[${jobId}] Selector "${sel}": ${count} matches`);
      if (count > 0 && !cardSelector) {
        cardSelector = sel;
      }
    }

    // If no selector worked, wait more and try again
    if (!cardSelector) {
      console.log(`[${jobId}] No card selector matched. Waiting 10s and retrying...`);
      await page.waitForTimeout(10000);
      await debugDomDump(page, jobId, '01-retry');

      for (const sel of CARD_SELECTORS) {
        const count = await page.locator(sel).count();
        console.log(`[${jobId}] Retry selector "${sel}": ${count} matches`);
        if (count > 0 && !cardSelector) {
          cardSelector = sel;
        }
      }
    }

    // Last resort: find any clickable element that looks like a result
    if (!cardSelector) {
      console.log(`[${jobId}] Trying last-resort selector discovery...`);
      const discoveredSelector = await page.evaluate(() => {
        // Look for <a> tags with aria-label that seem like business names
        const ariaLinks = document.querySelectorAll('a[aria-label]');
        if (ariaLinks.length > 2) return 'a[aria-label]';

        // Look for divs with jsaction containing click handlers
        const jsactionDivs = document.querySelectorAll('div[jsaction*="click"]');
        if (jsactionDivs.length > 2) return 'div[jsaction*="click"]';

        return null;
      });

      if (discoveredSelector) {
        cardSelector = discoveredSelector;
        console.log(`[${jobId}] Discovered fallback selector: ${cardSelector}`);
      }
    }

    if (!cardSelector) {
      await debugScreenshot(page, jobId, 'no-cards-found');
      await debugDomDump(page, jobId, 'no-cards-found');

      const noResults = await page.locator('text="No results found"').isVisible().catch(() => false);
      if (noResults) {
        db.prepare('UPDATE jobs SET status = ?, total_results = 0, completed_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run('completed', jobId);
        updateProgress(db, jobId, 100, 0, 'completed - no results');
        return [];
      }
      throw new Error('Could not find any result cards on Google Maps');
    }

    console.log(`[${jobId}] Using card selector: ${cardSelector}`);

    // Find the scrollable results container
    if (!resultsContainer) {
      resultsContainer = await page.evaluate((sel) => {
        const firstCard = document.querySelector(sel);
        if (!firstCard) return null;

        let el = firstCard.parentElement;
        while (el) {
          const style = getComputedStyle(el);
          if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
            el.setAttribute('data-scraper-feed', 'true');
            return '[data-scraper-feed="true"]';
          }
          el = el.parentElement;
        }
        return null;
      }, cardSelector);
      console.log(`[${jobId}] Scrollable container: ${resultsContainer || 'not found (will use body)'}`);
    }

    await debugScreenshot(page, jobId, '01-results-found');

    // ---- Scroll to load all results ----
    updateProgress(db, jobId, 8, 0, 'scrolling to load results');

    const scrollContainer = resultsContainer ? page.locator(resultsContainer) : null;
    let previousCount = 0;
    let noChangeCount = 0;

    for (let scroll = 0; scroll < CONFIG.MAX_SCROLLS; scroll++) {
      if (scrollContainer) {
        await scrollContainer.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
        });
      } else {
        // Scroll the page itself
        await page.evaluate(() => {
          const panel = document.querySelector('.m6QErb.DxyBCb');
          if (panel) panel.scrollTop = panel.scrollHeight;
        });
      }

      await page.waitForTimeout(CONFIG.SCROLL_PAUSE);

      // Check for end of list
      const endOfList = await page
        .locator('text="You\'ve reached the end of the list"')
        .isVisible()
        .catch(() => false);

      if (endOfList) {
        console.log(`[${jobId}] Reached end of list at scroll ${scroll}`);
        break;
      }

      // Count results
      const currentCount = await page.locator(cardSelector).count();

      // Stop scrolling if we have enough cards
      if (currentCount >= maxLeads) {
        console.log(`[${jobId}] Reached maxLeads target (${currentCount} >= ${maxLeads}), stopping scroll`);
        break;
      }

      if (currentCount === previousCount) {
        noChangeCount++;
        if (noChangeCount >= 3) break;
      } else {
        noChangeCount = 0;
        previousCount = currentCount;
        updateProgress(db, jobId, Math.min(10 + (scroll / CONFIG.MAX_SCROLLS) * 20, 30), currentCount, `found ${currentCount} listings, loading more...`);
      }
    }

    console.log(`[${jobId}] Scrolling done. Found ${previousCount} cards with selector "${cardSelector}"`);
    await debugScreenshot(page, jobId, '02-after-scroll');
    await debugDomDump(page, jobId, '02-after-scroll');

    // ---- Extract data from each card ----
    const cards = page.locator(cardSelector);
    const totalCards = await cards.count();

    if (totalCards === 0) {
      console.log(`[${jobId}] No cards found after scrolling`);
      db.prepare('UPDATE jobs SET status = ?, total_results = 0, completed_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run('completed', jobId);
      updateProgress(db, jobId, 100, 0, 'completed - no results');
      return [];
    }

    const results: ScrapedBusiness[] = [];
    const cardsToExtract = Math.min(totalCards, maxLeads);

    updateProgress(db, jobId, 30, cardsToExtract, `extracting details from ${cardsToExtract} businesses...`);

    console.log(`[${jobId}] Starting extraction of ${cardsToExtract} businesses (maxLeads: ${maxLeads})`);

    // First, collect all card URLs and basic info from the results list
    const cardData: Array<{ href: string; label: string }> = [];
    for (let i = 0; i < cardsToExtract; i++) {
      const card = cards.nth(i);
      const href = await card.getAttribute('href').catch(() => '') || '';
      const label = await card.getAttribute('aria-label').catch(() => '') || '';
      if (href && label) {
        cardData.push({ href, label });
      }
    }

    console.log(`[${jobId}] Collected ${cardData.length} card URLs to visit`);

    // Open a SEPARATE page for detail navigation (keeps search results page intact)
    const detailPage = await context.newPage();
    detailPage.setDefaultTimeout(30000);

    for (let i = 0; i < cardData.length; i++) {
      try {
        const { href, label } = cardData[i];
        console.log(`[${jobId}] Card ${i + 1}/${cardData.length}: "${label}"`);

        // Navigate the detail page (not the main search page)
        try {
          await detailPage.goto(href, { waitUntil: 'domcontentloaded', timeout: 25000 });
        } catch {
          // Even if domcontentloaded times out, the page may have partially loaded
          console.log(`[${jobId}] Card ${i + 1}: goto timed out, checking if content loaded anyway`);
        }

        // Poll for the detail panel content to render
        let detailLoaded = false;
        for (let w = 0; w < 10; w++) {
          await detailPage.waitForTimeout(1000);
          const h1 = await detailPage.locator('h1.DUwDvf').textContent({ timeout: 500 }).catch(() => '');
          if (h1 && h1.trim() && h1.trim() !== 'Results') {
            detailLoaded = true;
            break;
          }
        }

        // Debug: take screenshot of first 2 cards
        if (i < 2) {
          await debugScreenshot(detailPage, jobId, `03-card-${i}-detail`);
        }

        if (!detailLoaded) {
          if (i < 3) console.log(`[${jobId}] Card ${i + 1}: detail panel did not load after 10s`);
          // Fallback: use the aria-label as the name and extract coordinates from URL
          const coordsMatch = href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
          const placeMatch = href.match(/place\/([^/]+)/);
          const placeName = placeMatch ? decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')) : label;

          const fallbackBusiness: ScrapedBusiness = {
            name: label || placeName,
            address: '',
            phone: '',
            website: '',
            rating: null,
            reviewCount: null,
            category: '',
            latitude: coordsMatch ? parseFloat(coordsMatch[1]) : null,
            longitude: coordsMatch ? parseFloat(coordsMatch[2]) : null,
            googleMapsUrl: href,
            placeId: placeMatch ? placeMatch[1] : '',
            openingHours: '',
          };

          results.push(fallbackBusiness);
          saveLeadToDB(db, jobId, fallbackBusiness);
          console.log(`[${jobId}] [${results.length}/${cardData.length}] ${fallbackBusiness.name} (fallback - no detail)`);
          continue;
        }

        // Extract business details from the detail page
        const business = await extractBusinessDetails(detailPage, jobId, i);

        if (business && business.name && business.name !== 'Results') {
          results.push(business);
          saveLeadToDB(db, jobId, business);

          if (results.length <= 3 || results.length % 10 === 0) {
            console.log(`[${jobId}] [${results.length}/${cardData.length}] ${business.name} | ${business.phone} | ${business.address}`);
          }
        } else {
          // Use fallback data from card
          const fallbackBusiness: ScrapedBusiness = {
            name: label,
            address: '',
            phone: '',
            website: '',
            rating: null,
            reviewCount: null,
            category: '',
            latitude: null,
            longitude: null,
            googleMapsUrl: href,
            placeId: '',
            openingHours: '',
          };
          results.push(fallbackBusiness);
          saveLeadToDB(db, jobId, fallbackBusiness);
          console.log(`[${jobId}] [${results.length}/${cardData.length}] ${label} (fallback - extraction failed)`);
        }
      } catch (err) {
        console.warn(`[${jobId}] Card ${i + 1}/${cardData.length} failed: ${(err as Error).message?.slice(0, 120)}`);
        // Still save basic fallback data
        const { href, label } = cardData[i];
        const fallbackBusiness: ScrapedBusiness = {
          name: label,
          address: '',
          phone: '',
          website: '',
          rating: null,
          reviewCount: null,
          category: '',
          latitude: null,
          longitude: null,
          googleMapsUrl: href,
          placeId: '',
          openingHours: '',
        };
        results.push(fallbackBusiness);
        saveLeadToDB(db, jobId, fallbackBusiness);
        continue;
      }

      const pct = 30 + ((i + 1) / cardsToExtract) * 65;
      updateProgress(db, jobId, Math.round(pct), cardsToExtract, `extracted ${results.length}/${cardsToExtract} businesses`);
    }

    // Close the detail page
    await detailPage.close().catch(() => {});

    // ---- Done ----
    db.prepare(
      'UPDATE jobs SET status = ?, total_results = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run('completed', results.length, jobId);

    updateProgress(db, jobId, 100, results.length, 'completed');

    console.log(`[${jobId}] DONE! Extracted ${results.length}/${totalCards} businesses`);
    return results;
  } catch (error) {
    console.error(`[${jobId}] Scraping failed:`, error);
    db.prepare('UPDATE jobs SET status = ? WHERE id = ?').run('failed', jobId);
    updateProgress(db, jobId, 0, 0, `failed: ${(error as Error).message}`);
    throw error;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// ===========================
// HANDLE CONSENT POPUPS
// ===========================
async function handleConsentPopups(page: Page): Promise<void> {
  const consentSelectors = [
    'button:has-text("Accept all")',
    'button:has-text("Reject all")',
    'button:has-text("I agree")',
    '[aria-label="Accept all"]',
    'form[action*="consent"] button',
  ];

  for (const selector of consentSelectors) {
    try {
      const btn = page.locator(selector).first();
      if (await btn.isVisible({ timeout: 1500 })) {
        console.log(`Clicking consent: ${selector}`);
        await btn.click();
        await page.waitForTimeout(2000);
        return;
      }
    } catch {
      continue;
    }
  }
}

// ===========================
// EXTRACT DETAILS FROM SIDE PANEL
// ===========================
async function extractBusinessDetails(page: Page, jobId?: string, cardIndex?: number): Promise<ScrapedBusiness | null> {
  const t = CONFIG.DETAIL_TIMEOUT;
  const log = (msg: string) => {
    if (jobId !== undefined && cardIndex !== undefined) {
      console.log(`[${jobId}] Card ${cardIndex + 1} extract: ${msg}`);
    }
  };

  try {
    // Try multiple name selectors
    let name = '';
    const nameSelectors = [
      'h1.DUwDvf',
      'div[role="main"] h1',
      'h1.fontHeadlineLarge',
      'h1',
    ];

    for (const sel of nameSelectors) {
      name = await page.locator(sel).first().textContent({ timeout: t }).catch(() => '') || '';
      if (name) {
        log(`Name found with "${sel}": "${name.trim().slice(0, 40)}"`);
        break;
      }
    }

    if (!name) {
      log('No name found with any selector');
      return null;
    }

    // Try multiple address selectors
    const address = await page
      .locator('[data-item-id="address"] .fontBodyMedium')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('button[data-item-id="address"]')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('[aria-label*="Address"] .fontBodyMedium, [data-tooltip*="address"]')
      .first()
      .textContent({ timeout: t })
      .catch(() => '');

    // Try multiple phone selectors
    const phone = await page
      .locator('[data-item-id^="phone"] .fontBodyMedium')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('button[data-item-id^="phone"]')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('[aria-label*="Phone"]')
      .first()
      .textContent({ timeout: t })
      .catch(() => '');

    // Try multiple website selectors
    const website = await page
      .locator('[data-item-id="authority"] .fontBodyMedium')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('a[data-item-id="authority"]')
      .textContent({ timeout: t })
      .catch(() => '');

    const ratingText = await page
      .locator('div.F7nice span[aria-hidden="true"]')
      .first()
      .textContent({ timeout: t })
      .catch(() => '');

    const reviewText = await page
      .locator('div.F7nice span span')
      .textContent({ timeout: t })
      .catch(() => '');

    // Try multiple category selectors
    const category = await page
      .locator('button.DkEaL')
      .textContent({ timeout: t })
      .catch(() => '') ||
      await page
      .locator('[jsaction*="category"]')
      .first()
      .textContent({ timeout: t })
      .catch(() => '');

    const currentUrl = page.url();
    const coordsMatch = currentUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const placeIdMatch = currentUrl.match(/place\/([^/]+)/);

    log(`Extracted: name="${name.trim().slice(0, 30)}" addr="${(address || '').trim().slice(0, 30)}" phone="${(phone || '').trim()}"`);

    return {
      name: name?.trim() || '',
      address: address?.trim() || '',
      phone: phone?.trim() || '',
      website: website?.trim() || '',
      rating: ratingText ? parseFloat(ratingText) : null,
      reviewCount: reviewText ? parseInt(reviewText.replace(/[^0-9]/g, '')) : null,
      category: category?.trim() || '',
      latitude: coordsMatch ? parseFloat(coordsMatch[1]) : null,
      longitude: coordsMatch ? parseFloat(coordsMatch[2]) : null,
      googleMapsUrl: currentUrl,
      placeId: placeIdMatch ? placeIdMatch[1] : '',
      openingHours: '',
    };
  } catch (err) {
    log(`Exception: ${(err as Error).message?.slice(0, 80)}`);
    return null;
  }
}

// ===========================
// SAVE LEAD TO DATABASE
// ===========================
function saveLeadToDB(
  db: ReturnType<typeof getDB>,
  jobId: string,
  business: ScrapedBusiness
) {
  try {
    db.prepare(`
      INSERT INTO leads (
        job_id, name, address, phone, website, rating,
        review_count, category, latitude, longitude,
        google_maps_url, place_id, opening_hours
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      jobId,
      business.name,
      business.address,
      business.phone,
      business.website,
      business.rating,
      business.reviewCount,
      business.category,
      business.latitude,
      business.longitude,
      business.googleMapsUrl,
      business.placeId,
      business.openingHours
    );
  } catch (err) {
    console.warn('Failed to save lead:', (err as Error).message);
  }
}
