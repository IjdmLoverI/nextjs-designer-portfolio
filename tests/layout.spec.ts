import { expect, test, type Page } from "@playwright/test";

// Layout check at every window size we care about. It runs on the desktop project only,
// because it sets its own viewport; the mobile project would just repeat it.
const widths = [320, 390, 600, 768, 900, 962, 1024, 1100, 1366, 1920];
const heights = [700, 1000];
const pages = ["/", "/projects", "/projects/paylane-onboarding", "/projects/cragly-booking", "/projects/routeline-dashboard", "/about", "/contact", "/no-such-page"];

test.beforeEach(async ({ page: _ }, info) => {
  test.skip(info.project.name !== "desktop", "viewport is set by the test itself");
});
test.use({ reducedMotion: "reduce" });

type Problem = string;

async function problems(page: Page): Promise<Problem[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = document.documentElement.clientWidth;
    const name = (el: Element) => {
      const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
      return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${text}"`;
    };
    if (document.documentElement.scrollWidth > vw) {
      out.push(`page scrolls sideways: ${document.documentElement.scrollWidth}px > ${vw}px`);
    }
    const clipsAncestor = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (o !== "visible") return true;
      }
      return false;
    };
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none";
    };
    for (const el of document.body.querySelectorAll("*")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if ((r.right > vw + 1 || r.left < -1) && !clipsAncestor(el) && s.position !== "fixed") {
        out.push(`sticks out of the window: ${name(el)} (${Math.round(r.left)}..${Math.round(r.right)} of ${vw})`);
      }
      const tag = el.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "IMG" || tag === "SVG") continue;
      const clips = s.overflowX === "hidden" || s.overflowX === "clip";
      if (clips && el.scrollWidth > el.clientWidth + 1 && (el.textContent ?? "").trim()) {
        out.push(`text cut off: ${name(el)}`);
      }
      const scrolls = ["auto", "scroll"].includes(s.overflowY) || ["auto", "scroll"].includes(s.overflowX);
      if (scrolls && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
        out.push(`scroll box inside the page: ${name(el)}`);
      }
    }
    // No two pieces of text or controls may overlap inside the header, footer and cards.
    const groups = document.querySelectorAll("header, footer, [data-testid=project-card], form");
    for (const group of groups) {
      const items = [...group.querySelectorAll("a, p, h1, h2, h3, span, button, label, input, textarea, li")].filter(
        (e) => visible(e) && !e.closest("[aria-hidden=true]") && !e.classList.contains("sr-only"),
      );
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.contains(b) || b.contains(a)) continue;
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 2 && h > 2) out.push(`overlap: ${name(a)} and ${name(b)}`);
        }
      }
    }
    return [...new Set(out)];
  });
}

for (const path of pages) {
  test(`no broken layout on ${path} at every size`, async ({ page }) => {
    for (const height of heights) {
      for (const width of widths) {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await problems(page), `${path} at ${width}x${height}`).toEqual([]);
      }
    }
  });
}

test("contact form states stay inside the window at every width", async ({ page }) => {
  const longName = "Maximiliano-Alexandrovich".repeat(8);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const width of widths) {
      await page.setViewportSize({ width, height: 700 });
      await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${scheme === "dark" ? 2 : 1}.0.${width % 256}` });
      await page.goto("/contact");
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.getByText("Please enter your name.")).toBeVisible();
      expect(await problems(page), `errors at ${width} (${scheme})`).toEqual([]);

      await page.getByLabel("Name").fill(longName);
      await page.getByLabel("Email").fill("a".repeat(120) + "@example.com");
      await page.getByLabel("About the project").fill("word ".repeat(300) + "x".repeat(300));
      expect(await problems(page), `filled at ${width} (${scheme})`).toEqual([]);

      await page.getByLabel("Name").fill("Ann");
      await page.getByLabel("Email").fill("ann@example.com");
      await page.getByLabel("About the project").fill("A portfolio for a product designer, five pages, launch next month.");
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.getByRole("status")).toContainText("demo site");
      expect(await problems(page), `sent at ${width} (${scheme})`).toEqual([]);
    }
  }
});
