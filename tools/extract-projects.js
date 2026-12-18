/*
 * Extracts every case-study page into data/projects/<slug>.json so the homepage can show it
 * in an overlay, copies the images into images/projects/<slug>/, and writes a check report
 * (tools/extract-report.md) comparing the original page with the JSON.
 *
 * Words, order, images and captions are kept exactly as they are on the original page. Only
 * the structure is simplified into an ordered list of blocks:
 *   heading   { level: 1|2|3, html }
 *   paragraph { html, strong? }          inline html: <strong> <em> <a> <br>
 *   list      { ordered, items: [html] }
 *   image     { src, original, alt, width, height }   snapshot: n = screenshot of a live-Framer section
 *                                                     (alt holds that section's exact words, in order)
 *   video     { src, original, autoplay, loop, muted }   copied to videos/projects/<slug>/
 *   embed     { provider, src }          e.g. Vimeo players
 *   svg       { markup, width, height }  inline vector artwork from the page
 *   row       { columns: [[blocks], ...] }  content shown side by side on the page
 *
 * Why a browser and not an HTML parser: 7 of the 10 pages (SoundCloud DS and the CIID projects)
 * contain no content in their HTML; Framer's JavaScript builds it in the browser. So each local
 * .html file is opened in headless Chromium and read once it has rendered. The .html files are
 * only read, never changed.
 *
 * Usage (from the repo root):
 *   npx serve -l 8765 .                                  # in another terminal (Framer pages need clean URLs)
 *   NODE_PATH=$(npm root -g) node tools/extract-projects.js [http://localhost:8765]
 *
 * Requires Playwright and network access to framerusercontent.com (to download images).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:8765';
const SLUGS = process.env.ONLY ? process.env.ONLY.split(',') : ['matchmaker', 'saintgobain', 'soundcloud-ds', 'docflix', 'tactiquest', 'cura-collective', 'lume', 'keywe', 'fortuna', 'dumbputer'];
const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data', 'projects');
const IMAGES = path.join(ROOT, 'images', 'projects');
const VIDEOS = path.join(ROOT, 'videos', 'projects');
const MAX_W = 2048; // largest image width copied into the repo
// Pages whose design-system demos are built from live Framer elements (buttons, spacing bars,
// type specimens) rather than images. Those sections are captured as 2x screenshots of the
// original page; their exact words, in order, go into the image's alt text.
const SNAPSHOT_SECTIONS = ['soundcloud-ds'];

// Runs inside the page: walks the rendered DOM and returns blocks + the numbers for the check.
function extractInPage(snapshots) {
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'contents') return true;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Site chrome (Framer header, footer, pager) is not project content.
  const isChrome = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
    if (/All Rights Reserved/.test(t) && t.length < 700) return true;
    if (/ABOUT ME/.test(t) && /LinkedIN/i.test(t) && t.length < 120) return true;
    if (getComputedStyle(el).position === 'fixed') return true;
    if (/Sitemap/i.test(t) && /Socials/i.test(t) && t.length < 400) return true;
    if (/^(Previous )?Go To Top( Next)?$/i.test(t)) return true;
    return false;
  };
  const inChrome = (el, root) => { for (let c = el; c && c !== root; c = c.parentElement) if (isChrome(c)) return true; return false; };
  const textKind = (el) => {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const fw = parseInt(getComputedStyle(el).fontWeight, 10);
    if (fs >= 40) return { type: 'heading', level: 1 };
    if (fs >= 28) return { type: 'heading', level: 2 };
    if (fs >= 21) return { type: 'heading', level: 3 };
    return fw >= 600 ? { type: 'paragraph', strong: true } : { type: 'paragraph' };
  };

  const inline = (node) => {
    if (node.nodeType === 3) return esc(node.textContent);
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const inner = Array.from(node.childNodes).map(inline).join('');
    if (tag === 'strong' || tag === 'b') return `<strong>${inner}</strong>`;
    if (tag === 'em' || tag === 'i') return `<em>${inner}</em>`;
    if (tag === 'br') return '<br>';
    if (tag === 'a') return `<a href="${esc(node.getAttribute('href') || '')}">${inner}</a>`;
    return inner;
  };

  // Rich text → heading / paragraph / list blocks.
  const rich = (root) => {
    const out = [];
    const visit = (node) => {
      if (node.nodeType === 3) {
        if (node.textContent.trim()) out.push({ type: 'paragraph', html: esc(node.textContent.trim()) });
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (/^h[1-6]$|^p$/.test(tag)) {
        if (!node.textContent.trim()) return;
        out.push({ ...textKind(node), html: Array.from(node.childNodes).map(inline).join('').trim() });
      } else if (tag === 'ul' || tag === 'ol') {
        out.push({ type: 'list', ordered: tag === 'ol', items: Array.from(node.children).map((li) => Array.from(li.childNodes).map(inline).join('').trim()) });
      } else Array.from(node.childNodes).forEach(visit);
    };
    Array.from(root.childNodes).forEach(visit);
    return out;
  };

  const best = (img) => {
    // Pick the largest srcset candidate up to MAX_W, else src.
    const set = (img.getAttribute('srcset') || '').split(',').map((s) => s.trim().split(/\s+/)).filter((p) => p[0])
      .map(([u, w]) => ({ u, w: parseInt(w, 10) || 0 })).sort((a, b) => a.w - b.w);
    const fit = set.filter((c) => c.w && c.w <= 2048);
    return (fit.length ? fit[fit.length - 1].u : set.length ? set[0].u : null) || img.getAttribute('src') || img.currentSrc;
  };

  const svg = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    const clone = el.cloneNode(true);
    const ids = new Set();
    const collect = (node) => node.querySelectorAll('use').forEach((u) => {
      const ref = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').replace(/^#/, '');
      if (ref && !ids.has(ref)) { ids.add(ref); const t = document.getElementById(ref); if (t) collect(t); }
    });
    collect(el);
    if (ids.size) {
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      ids.forEach((id) => { const t = document.getElementById(id); if (t && !el.contains(t)) defs.appendChild(t.cloneNode(true)); });
      clone.insertBefore(defs, clone.firstChild);
    }
    clone.removeAttribute('class'); clone.removeAttribute('style');
    clone.setAttribute('width', Math.round(r.width)); clone.setAttribute('height', Math.round(r.height));
    if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${Math.round(r.width)} ${Math.round(r.height)}`);
    return { type: 'svg', markup: clone.outerHTML, width: Math.round(r.width), height: Math.round(r.height) };
  };

  const notes = [];
  const media = (el) => {
    const tag = el.tagName.toLowerCase();
    const r = el.getBoundingClientRect();
    if (tag === 'img') return { type: 'image', original: best(el), alt: el.getAttribute('alt') || '', width: el.naturalWidth || Math.round(r.width), height: el.naturalHeight || Math.round(r.height) };
    if (tag === 'video') return { type: 'video', src: el.currentSrc || el.getAttribute('src') || el.querySelector('source')?.src || '', autoplay: el.autoplay, loop: el.loop, muted: el.muted || el.autoplay };
    if (tag === 'iframe') {
      const provider = /vimeo/.test(el.src) ? 'vimeo' : /youtube/.test(el.src) ? 'youtube' : 'other';
      notes.push(`Embedded ${provider} player: ${el.src.split('?')[0]}`);
      return { type: 'embed', provider, src: el.src };
    }
    return null;
  };
  const bgImage = (el) => {
    const m = (getComputedStyle(el).backgroundImage || '').match(/url\("?(https:\/\/framerusercontent[^")]+)"?\)/);
    if (!m) return null;
    const r = el.getBoundingClientRect();
    return { type: 'image', original: m[1], alt: '', width: Math.round(r.width), height: Math.round(r.height), background: true };
  };
  const isRow = (el) => {
    const kids = Array.from(el.children).filter(visible);
    if (kids.length < 2) return false;
    const rects = kids.map((k) => k.getBoundingClientRect());
    for (let i = 1; i < rects.length; i++) if (rects[i].top < rects[i - 1].bottom - 4 && Math.abs(rects[i].left - rects[i - 1].left) > 20) return true;
    return false;
  };

  // A "component demo" on the SoundCloud page: built in Inter (SoundCloud's typeface) and/or from
  // icons, bars and swatches. The page's own section headings (Crimson Pro, 30px+), running text
  // (more than 12 words) and photos are never inside one, so they stay real text and images.
  const leaves = (el) => Array.from(el.querySelectorAll('*')).filter((e) => !e.closest('svg') && e.children.length === 0 && e.textContent.trim() && visible(e));
  const decor = (el) => Array.from(el.querySelectorAll('div')).filter((d) => !d.textContent.trim() && !d.querySelector('svg,img') && visible(d) && (getComputedStyle(d).backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(getComputedStyle(d).borderTopWidth) > 0)).length;
  const isDemo = (el) => {
    if (el.querySelector('img,video,iframe')) return false;
    const h = el.getBoundingClientRect().height;
    if (h < 40 || h > innerHeight - 40) return false;   // taller sections are split into smaller shots
    const ls = leaves(el);
    for (const l of ls) {
      const cs = getComputedStyle(l);
      if (l.textContent.trim().split(/\s+/).length > 12) return false;
      if (/Crimson/i.test(cs.fontFamily) && parseFloat(cs.fontSize) >= 30) return false;
    }
    const svgs = Array.from(el.querySelectorAll('svg')).filter(visible).length;
    const inter = ls.some((l) => /^"?Inter/i.test(getComputedStyle(l).fontFamily));
    const d = decor(el);
    if (!inter && !svgs && d < 3) return false;
    return ls.length + svgs + d >= 3;
  };
  const snapText = (el) => {
    let t = '', last = null;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) { if (n.tagName === 'BR') last = null; continue; }
      const p = n.parentElement;
      if (!p || (p.closest('svg') ? !visible(p.closest('svg')) : !visible(p))) continue;
      let b = p; while (b && getComputedStyle(b).display === 'inline') b = b.parentElement;
      if (p.closest('svg')) b = n;
      t += (b === last ? '' : ' ') + n.textContent; last = b;
    }
    return t.replace(/\s+/g, ' ').trim();
  };
  let snapId = 0;

  const walk = (el) => {
    if (el.nodeType !== 1) return [];
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript') return [];
    if (!visible(el) || isChrome(el)) return [];
    if (snapshots && isDemo(el)) {
      const r = el.getBoundingClientRect();
      el.setAttribute('data-snap', ++snapId);
      return [{ type: 'image', snapshot: snapId, alt: snapText(el), width: Math.round(r.width), height: Math.round(r.height) }];
    }
    if (tag === 'svg') { const s = svg(el); return s ? [s] : []; }
    if (tag === 'img' || tag === 'video' || tag === 'iframe') { const m = media(el); return m ? [m] : []; }
    if (el.getAttribute('data-framer-component-type') === 'RichTextContainer') return rich(el);
    const ownText = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (ownText && el.children.length === 0) return [{ ...textKind(el), html: esc(el.textContent.trim()) }];
    const bg = bgImage(el);
    const parts = Array.from(el.children).map(walk).filter((b) => b.length);
    const own = bg ? [bg] : [];
    if (!parts.length) return own;
    if (parts.length > 1 && isRow(el)) return [...own, { type: 'row', columns: parts }];
    return [...own, ...parts.flat()];
  };

  const main = document.querySelector('#main');
  const blocks = walk(main);

  // ---- Numbers from the original page ----
  // Text nodes inside the same block (paragraph, heading, list item) are joined without a space,
  // so a word split across inline tags (e.g. a linked name followed by a comma) counts once.
  const block = (el) => { for (let c = el; c; c = c.parentElement) if (getComputedStyle(c).display !== 'inline') return c; return main; };
  let flatText = '', lastBlock = null;
  const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = tw.nextNode())) {
    if (n.nodeType === 1) { if (n.tagName === 'BR') lastBlock = null; continue; } // a line break separates words
    const p = n.parentElement;
    if (!p || p.closest('script,style') || (p.closest('svg') ? !visible(p.closest('svg')) : !visible(p))) continue;
    if (inChrome(p, main)) continue;
    const b = p.closest('svg') ? n : block(p);
    flatText += (b === lastBlock ? '' : ' ') + n.textContent;
    lastBlock = b;
  }
  const pageWords = flatText.split(/\s+/).filter(Boolean);
  const allImgs = Array.from(main.querySelectorAll('img')).filter((i) => !inChrome(i, main));
  const shownImgs = allImgs.filter(visible);
  const bgImgs = Array.from(main.querySelectorAll('*')).filter((e) => visible(e) && !inChrome(e, main) && /framerusercontent/.test(getComputedStyle(e).backgroundImage));
  if (allImgs.length !== shownImgs.length) notes.push(`${allImgs.length - shownImgs.length} image(s) in the HTML are hidden on desktop (other breakpoints' copies or carousel slides); left out`);
  // Carousels / sliders: horizontally scrolling or clipped strips with several media.
  Array.from(main.querySelectorAll('*')).forEach((e) => {
    if (inChrome(e, main) || !visible(e)) return;
    const cs = getComputedStyle(e);
    if (/auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 20) notes.push('Horizontally scrolling strip (carousel)');
    const name = e.getAttribute('data-framer-name') || '';
    if (/slide|carousel|ticker|marquee/i.test(name) && e.querySelectorAll('img,video').length > 1) notes.push(`Framer component "${name}"`);
  });
  if (snapId) notes.push(`${snapId} section(s) built from live Framer elements captured as screenshots (words kept in alt text)`);
  return { title: document.title, blocks, pageWords, pageImages: shownImgs.length + bgImgs.length, snapshots: snapId, notes: [...new Set(notes)] };
}

// ---- Node side ----
const words = (blocks) => {
  const out = [];
  const strip = (h) => h.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const svgText = (m) => (m.match(/<text[\s\S]*?<\/text>/g) || []).map((t) => strip(t));
  const visit = (b) => {
    if (b.type === 'row') return b.columns.forEach((c) => c.forEach(visit));
    if (b.html) out.push(...strip(b.html).split(/\s+/).filter(Boolean));
    if (b.items) b.items.forEach((i) => out.push(...strip(i).split(/\s+/).filter(Boolean)));
    if (b.type === 'svg') svgText(b.markup).forEach((t) => out.push(...t.split(/\s+/).filter(Boolean)));
    if (b.snapshot) out.push(...b.alt.split(/\s+/).filter(Boolean));
  };
  blocks.forEach(visit);
  return out;
};
const each = (blocks, fn) => blocks.forEach((b) => (b.type === 'row' ? b.columns.forEach((c) => each(c, fn)) : fn(b)));

async function download(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

(async () => {
  fs.mkdirSync(DATA, { recursive: true });
  const browser = await chromium.launch();
  // deviceScaleFactor 2 so section screenshots are sharp on retina screens.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const report = ['# Extraction check report', '', `Generated by \`tools/extract-projects.js\` on ${new Date().toISOString().slice(0, 10)}.`, '',
    '| Project | Words (page) | Words (JSON) | Same words, same order | Images (page) | Images (JSON) | Videos | Embeds | Vector art |',
    '|---|---|---|---|---|---|---|---|---|'];
  const notesOut = [];
  let allOk = true;
  for (const slug of SLUGS) {
    await page.goto(`${BASE}/${slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); }
      window.scrollTo(0, 0);
    });
    // Animated number counters (Framer "Counter_Value") start at 0 and count up once in view:
    // show each one and wait until its text stops changing, so the final number is extracted.
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const c of document.querySelectorAll('[data-framer-name="Counter_Value"]')) {
        c.scrollIntoView({ block: 'center' });
        let last = '', same = 0;
        for (let i = 0; i < 60 && same < 5; i++) {
          await wait(100);
          const t = c.textContent;
          same = t === last ? same + 1 : 0;
          last = t;
        }
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(extractInPage, SNAPSHOT_SECTIONS.includes(slug));

    // Copy images and videos into the repo and point the blocks at the local files.
    const dir = path.join(IMAGES, slug);
    fs.mkdirSync(dir, { recursive: true });
    const snaps = [];
    each(r.blocks, (b) => { if (b.snapshot) snaps.push(b); });
    // Hide the Framer site header and floating buttons so they don't sit on top of the shots.
    if (snaps.length) await page.evaluate(() => document.querySelectorAll('body *').forEach((e) => { if (getComputedStyle(e).position === 'fixed') e.style.visibility = 'hidden'; }));
    for (const b of snaps) {
      const name = `section-${String(b.snapshot).padStart(2, '0')}.png`;
      await page.locator(`[data-snap="${b.snapshot}"]`).screenshot({ path: path.join(dir, name), animations: 'disabled' });
      b.src = `images/projects/${slug}/${name}`;
      b.width *= 2; b.height *= 2;
    }
    const jobs = [];
    each(r.blocks, (b) => {
      if (b.type === 'video' && /^https:\/\/framerusercontent\.com\//.test(b.src)) {
        const vdir = path.join(VIDEOS, slug);
        fs.mkdirSync(vdir, { recursive: true });
        const name = path.basename(new URL(b.src).pathname);
        b.original = b.src;
        b.src = `videos/projects/${slug}/${name}`;
        jobs.push(download(b.original, path.join(vdir, name)));
        return;
      }
      if (b.type !== 'image' || b.snapshot) return;
      const u = new URL(b.original);
      const name = path.basename(u.pathname);
      b.src = `images/projects/${slug}/${name}`;
      jobs.push(download(b.original, path.join(dir, name)));
    });
    await Promise.all(jobs);

    const json = { slug, title: r.title.replace(/\s*[|–-].*$/, '').trim(), source: `${slug}.html`, blocks: r.blocks };
    fs.writeFileSync(path.join(DATA, `${slug}.json`), JSON.stringify(json, null, 1) + '\n');

    const got = words(r.blocks);
    if (process.env.DUMP) fs.writeFileSync(path.join(process.env.DUMP, slug + ".json"), JSON.stringify({ page: r.pageWords, got }));
    const same = got.join('').replace(/\s+/g, '') === r.pageWords.join('').replace(/\s+/g, '');
    const c = { image: 0, video: 0, embed: 0, svg: 0 };
    each(r.blocks, (b) => { if (b.type in c) c[b.type]++; });
    const ok = same && got.length === r.pageWords.length && c.image - r.snapshots === r.pageImages;
    allOk = allOk && ok;
    report.push(`| ${slug} | ${r.pageWords.length} | ${got.length} | ${same ? 'yes' : '**NO**'} | ${r.pageImages} | ${c.image - r.snapshots}${r.snapshots ? ` + ${r.snapshots} section shots` : ''} | ${c.video} | ${c.embed} | ${c.svg} |`);
    if (r.notes.length) notesOut.push(`- **${slug}**: ${r.notes.join('; ')}`);
    console.log(`${slug}: ${ok ? 'OK' : 'MISMATCH'} — words ${r.pageWords.length}/${got.length}, images ${r.pageImages}/${c.image}, videos ${c.video}, embeds ${c.embed}, svg ${c.svg}`);
  }
  report.push('', allOk ? 'All projects match.' : '**Some projects do not match — see above.**', '', '## Things that are not plain text or images', '', ...(notesOut.length ? notesOut : ['None.']), '');
  fs.writeFileSync(path.join(__dirname, 'extract-report.md'), report.join('\n'));
  await browser.close();
})();
