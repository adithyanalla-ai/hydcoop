import type { Page } from "@playwright/test";

/** Visible text that collides with other text, icons or controls, or spills out of its own box.
    Document overflow checks miss all three. */
export function layoutFaults(page: Page) {
  return page.evaluate(() => {
    const hidden = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0" || (s.position === "absolute" && e.clientWidth <= 1)) return true;
        if (e.getAttribute("aria-hidden") === "true" && e.tagName !== "svg" && !e.closest("button, a, h1, h2, h3")) return true;
        if (e.tagName === "DETAILS" && !(e as HTMLDetailsElement).open && el.closest("summary") === null) return true;
      }
      return false;
    };
    // The part of a box that a clipping ancestor lets through.
    const clip = (el: Element, r: DOMRect) => {
      let { left, right, top, bottom } = r;
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.overflowX !== "visible" || s.overflowY !== "visible") { const b = e.getBoundingClientRect(); left = Math.max(left, b.left); right = Math.min(right, b.right); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
      }
      return { left, right, top, bottom };
    };
    // Pinned bars are compared only among themselves: page content scrolls underneath them by design.
    const layer = (el: Element) => { for (let e: Element | null = el; e; e = e.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(e).position)) return e; return null; };
    const broken: string[] = [];
    const items: { el: Element; layer: Element | null; box: { left: number; right: number; top: number; bottom: number }; name: string }[] = [];
    const add = (el: Element, r: DOMRect, name: string) => { const box = clip(el, r); if (box.right - box.left > 1 && box.bottom - box.top > 1) items.push({ el, layer: layer(el), box, name }); };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent!.trim(), el = n.parentElement!;
      if (!text || ["SCRIPT", "STYLE", "OPTION", "NOSCRIPT"].includes(el.tagName) || hidden(el)) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      // A word split across two lines reads as a mistake. Hyphens, e-mail parts and punctuation are fair break points.
      for (const m of n.textContent!.matchAll(/[^\s\-\/@.,:;()·₹_]{2,}/g)) {
        const word = document.createRange(); word.setStart(n, m.index); word.setEnd(n, m.index + m[0].length);
        if (!el.closest("svg") && new Set([...word.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size > 1) broken.push(`word broken: "${m[0]}"`);
      }
      // Line boxes are taller than the letters in Telugu and Hindi, so only the middle of each line counts.
      for (const r of range.getClientRects()) add(el, new DOMRect(r.x, r.y + r.height * 0.2, r.width, r.height * 0.6), text.slice(0, 30));
    }
    for (const el of document.querySelectorAll("svg, button, input, select, textarea")) if (!hidden(el) && !el.matches("button[popovertarget]") && !el.parentElement!.closest("svg") && !el.matches("svg.recharts-surface")) add(el, el.getBoundingClientRect(), `<${el.tagName.toLowerCase()} ${el.getAttribute("aria-label") ?? ""}>`);
    const bad: string[] = [...broken];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el) || a.layer !== b.layer) continue;
      const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      // An icon or button placed inside a field's own padding is intended.
      const inPadding = (f: typeof a, o: typeof a) => { if (f.el.tagName !== "INPUT") return false; const s = getComputedStyle(f.el); return o.box.right <= f.box.left + parseFloat(s.paddingLeft) + 2 || o.box.left >= f.box.right - parseFloat(s.paddingRight) - 2; };
      if (w > 2 && h > 2 && !inPadding(a, b) && !inPadding(b, a)) bad.push(`overlap: "${a.name}" / "${b.name}" ${Math.round(w)}x${Math.round(h)}`);
    }
    for (const el of document.querySelectorAll<HTMLElement>("h1, h2, h3, h4, p, a, button, label, legend, dt, dd, th, td, li, .money, .badge")) {
      if (hidden(el) || !el.clientWidth || el.closest("[class*='overflow-x']") || getComputedStyle(el).textOverflow === "ellipsis") continue;
      // The information button has an enlarged touch area that may reach a few pixels past its row.
      const slack = el.querySelector("button[popovertarget]") ? parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.4 : 2;
      if ([...el.querySelectorAll("*")].some((c) => getComputedStyle(c).position === "absolute")) continue; // corner badges
      if (el.scrollWidth - el.clientWidth > slack) bad.push(`spills: ${el.tagName.toLowerCase()} "${el.innerText.trim().slice(0, 30)}" +${el.scrollWidth - el.clientWidth}px`);
    }
    for (const el of document.querySelectorAll<HTMLElement>(".money")) {
      if (hidden(el) || el.children.length || !/[₹%]/.test(el.textContent!)) continue;
      const range = document.createRange(); range.selectNodeContents(el);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) bad.push(`amount wraps: "${el.innerText}"`);
    }
    return [...new Set(bad)];
  });
}
