import { test, expect, type Page } from "@playwright/test";

// The dev server's policy is looser ('unsafe-eval', ws: for HMR). Run with BASE_URL
// pointing at `next start` to check the production policy.

const ROUTES = [
  "/",
  "/about",
  "/adviser",
  "/brochure",
  "/collaboration",
  "/compliance",
  "/environment",
  "/faq",
  "/people",
  "/privacy-policy",
];

/** Record CSP violations on the page into window.__csp. */
async function watchCsp(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const w = window as unknown as { __csp?: string[] };
      (w.__csp ??= []).push(`${e.violatedDirective} blocked ${e.blockedURI}`);
    });
  });
}

const readCsp = (page: Page) =>
  page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);

test.describe("security headers", () => {
  test("every page sends the hardening headers", async ({ request }) => {
    for (const route of ROUTES) {
      const res = await request.get(route);
      expect(res.status(), route).toBe(200);
      const h = res.headers();

      expect(h["x-content-type-options"], route).toBe("nosniff");
      expect(h["x-frame-options"], route).toBe("DENY");
      expect(h["cross-origin-opener-policy"], route).toBe("same-origin");
      expect(h["referrer-policy"], route).toBe("strict-origin-when-cross-origin");
      expect(h["permissions-policy"], route).toContain("camera=()");
      expect(h["strict-transport-security"], route).toContain("max-age=63072000");
      expect(h["x-powered-by"], route).toBeUndefined();

      const csp = h["content-security-policy"] ?? "";
      expect(csp, route).toContain("default-src 'self'");
      expect(csp, route).toContain("object-src 'none'");
      expect(csp, route).toContain("frame-ancestors 'none'");
      expect(csp, route).toContain("base-uri 'self'");
      expect(csp, route).toContain("form-action 'self'");
      // Fonts and styles are self-hosted: no third-party origin in the policy.
      expect(csp, route).not.toMatch(/https?:\/\//);
    }
  });

  test("no page breaks the content security policy on load", async ({ page }) => {
    await watchCsp(page);
    const violations: string[] = [];
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      await page.waitForTimeout(1_500); // let lottie, video, audio and lazy images start
      violations.push(...(await readCsp(page)).map((v) => `${route}: ${v}`));
    }
    expect(violations).toEqual([]);
  });

  test("clicking through the site breaks no policy either", async ({ page }) => {
    await watchCsp(page);

    // Home: first click unlocks the music; then open the booking form.
    await page.goto("/", { waitUntil: "load" });
    await page.mouse.click(700, 450);
    await page.waitForTimeout(2_000);
    const book = page.getByRole("button", { name: /Book an Appointment/i }).first();
    await book.click();
    await expect(page.locator("form").first()).toBeVisible();
    const home = await readCsp(page);

    // Brochure: turn pages, which loads more page images.
    await page.goto("/brochure", { waitUntil: "load" });
    await page.waitForTimeout(1_500);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1_200);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1_200);
    const brochure = await readCsp(page);

    expect([...home, ...brochure]).toEqual([]);
  });
});
