import { test, expect, type Page } from "@playwright/test";

const OVERLAY = '[data-testid="page-transition"]';

// Design target: a page change takes about 1.8s (cover 1.1s + render + fade 0.6s).
// Production prefetches routes; dev mode does not, so it fetches after the click.
// Run with BASE_URL pointing at `next start` to check the production budget.
const NAV_MIN_MS = 1_600; // faster than this and the transition feels rushed
const NAV_BUDGET_MS = process.env.BASE_URL ? 2_100 : 2_600;

/** Visit each route once so dev-mode compile time does not count toward nav timing. */
async function warm(page: Page, routes: string[]) {
  for (const r of routes) await page.goto(r, { waitUntil: "load" });
}

test.describe("page-to-page navigation", () => {
  test("client navigation takes about 1.8s and the transition overlay clears", async ({ page }) => {
    await warm(page, ["/faq", "/about"]);

    const link = page.locator('a[href="/faq"]').first();
    await expect(link).toHaveCount(1);

    // Time inside the page, polled every frame: expect() polling backs off to 1s steps.
    const done = page.waitForFunction(
      (sel) => location.pathname === "/faq" && !document.querySelector(sel),
      OVERLAY,
      { polling: "raf", timeout: 10_000 } // dev compiles can be slow under parallel load
    );
    const start = await page.evaluate(() => performance.now());
    await link.dispatchEvent("click");
    await done;
    const elapsed = (await page.evaluate(() => performance.now())) - start;

    expect(elapsed).toBeGreaterThan(NAV_MIN_MS);
    expect(elapsed).toBeLessThan(NAV_BUDGET_MS);
  });

  test("overlay never stays stuck when the next page does not arrive", async ({ page }) => {
    await warm(page, ["/about"]);

    // Hold every request for /faq forever: the route change never completes.
    await page.route(/\/faq(\?|$)/, () => new Promise(() => {}));

    await page.locator('a[href="/faq"]').first().dispatchEvent("click");
    await expect(page.locator(OVERLAY).first()).toBeAttached({ timeout: 1_000 });
    await expect(page.locator(OVERLAY)).toHaveCount(0, { timeout: 8_000 });
  });

  test("double click starts one transition and lands on the target", async ({ page }) => {
    await warm(page, ["/faq", "/about"]);

    const link = page.locator('a[href="/faq"]').first();
    // Count every history write the router makes for /faq.
    await page.evaluate(() => {
      const w = window as unknown as { __faqWrites: number };
      w.__faqWrites = 0;
      for (const m of ["pushState", "replaceState"] as const) {
        const orig = history[m].bind(history);
        history[m] = (data, unused, url) => {
          if (url && new URL(String(url), location.href).pathname === "/faq") w.__faqWrites++;
          return orig(data, unused, url);
        };
      }
    });
    await link.dispatchEvent("click");
    await link.dispatchEvent("click");
    // One transition = one pair of overlay layers.
    await expect(page.locator(OVERLAY)).toHaveCount(2);
    await page.waitForURL((u) => u.pathname === "/faq");
    await expect(page.locator(OVERLAY)).toHaveCount(0, { timeout: 5_000 });
    await expect(page).toHaveURL(/\/faq$/);
    await page.waitForTimeout(1_500); // a second, late push would land in this window
    expect(await page.evaluate(() => (window as unknown as { __faqWrites: number }).__faqWrites)).toBe(1);
  });

  test("ctrl+click opens a new tab and leaves the current page alone", async ({ page, context }) => {
    await warm(page, ["/about"]);

    const link = page.locator('footer a[href="/faq"]');
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      link.click({ modifiers: ["Control"] }),
    ]);
    await popup.waitForURL((u) => u.pathname === "/faq");
    await page.waitForTimeout(1_000); // a hijacked click would have covered and navigated by now
    expect(new URL(page.url()).pathname).toBe("/about");
    await expect(page.locator(OVERLAY)).toHaveCount(0);
  });
});
