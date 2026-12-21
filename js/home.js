/* ==========================================================================
   Sahil Islam — Homepage motion & behaviour
   GSAP + ScrollTrigger + SplitText, Lenis smooth scroll (desktop only).
   Follows DESIGN.md: pin/scrub on desktop only, one-shot reveals on mobile,
   nothing animated for prefers-reduced-motion.
   ========================================================================== */
(() => {
  'use strict';

  const EASE = 'expo.out';          // entrances
  const EASE_SOFT = 'power3.out';   // small UI moves
  const EASE_SCRUB = 'power2.inOut';
  const EASE_LOOP = 'sine.inOut';
  // Phones = narrower than 768px, or held sideways (short viewport + touch). Same queries as css/home.css.
  const MOBILE = '(max-width: 767px), (max-height: 500px) and (pointer: coarse)';
  const DESKTOP = '(min-width: 768px) and (min-height: 501px), (min-width: 768px) and (pointer: fine)';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasLibs = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined' && typeof window.SplitText !== 'undefined';
  const motion = hasLibs && !reduceMotion;

  // If the CDN failed or motion is reduced, make sure nothing stays hidden.
  if (!motion) document.documentElement.classList.add('reduced-motion');

  let lenis = null;

  const scrollToTarget = (target, opts = {}) => {
    if (lenis) lenis.scrollTo(target, { duration: 1.4, ...opts });
    else if (target === 0) window.scrollTo({ top: 0, behavior: opts.immediate || reduceMotion ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: opts.immediate || reduceMotion ? 'auto' : 'smooth' });
  };

  /* ========================================================================
     Always-on behaviour (works with or without motion)
     ======================================================================== */

  function initCopyEmail() {
    const live = $('[data-live]');
    $$('[data-copy]').forEach((btn) => {
      const hint = $('[data-copy-hint]', btn);
      const original = hint ? hint.textContent : '';
      let timer;
      btn.addEventListener('click', async () => {
        const text = btn.dataset.copy;
        let ok = false;
        try {
          await navigator.clipboard.writeText(text);
          ok = true;
        } catch (e) {
          // Fallback for file:// and older browsers
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;opacity:0;';
          document.body.appendChild(ta);
          ta.select();
          try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
          ta.remove();
        }
        if (!ok) { window.location.href = 'mailto:' + text; return; }
        btn.classList.add('is-copied');
        if (hint) hint.textContent = 'Copied!';
        if (live) live.textContent = 'Email copied';
        clearTimeout(timer);
        timer = setTimeout(() => {
          btn.classList.remove('is-copied');
          if (hint) hint.textContent = original;
          if (live) live.textContent = '';
        }, 2000);
      });
    });
  }

  function initMarquee() {
    // Duplicate the logos once so the CSS loop (-50%) is seamless.
    $$('.marquee-track').forEach((track) => {
      Array.from(track.children).forEach((li) => {
        const clone = li.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
      track.classList.add('is-looping');
    });
  }

  function initHeader() {
    const header = $('[data-header]');
    if (!header) return;
    const darkSections = $$('.touch, .manifesto, .explore, .footer');
    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 10);
      if (motion) {
        if (y > lastY + 2 && y > window.innerHeight * 0.8) header.classList.add('is-hidden');
        else if (y < lastY - 2 || y < 40) header.classList.remove('is-hidden');
      }
      lastY = y;
      // Invert colours when a dark section sits under the header.
      const probe = header.offsetHeight / 2;
      header.classList.toggle('on-dark', darkSections.some((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= probe && r.bottom >= probe;
      }));
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
  }

  function initAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      const id = a.getAttribute('href');
      if (id === '#' || id.startsWith('#/') || a.hasAttribute('data-pj-next')) return;
      a.addEventListener('click', (e) => {
        const target = id === '#top' ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        scrollToTarget(target);
        history.replaceState(history.state, '', id === '#top' ? location.pathname + location.search : id);
      });
    });
  }

  function scrollToHashOnLoad() {
    const id = location.hash;
    if (!id || id.length < 2 || id.startsWith('#project-') || id.startsWith('#/')) return;
    const target = $(id);
    if (!target) return;
    const jump = () => scrollToTarget(target, { immediate: true, force: true });
    jump();
    if (!motion) return;
    // Pins add height as they refresh (fonts, images), so re-apply the jump
    // after every refresh until the page settles or the visitor scrolls.
    let pending = true;
    const stop = () => { pending = false; };
    ScrollTrigger.addEventListener('refresh', () => { if (pending) jump(); });
    ['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, stop, { once: true, passive: true }));
    window.addEventListener('load', () => setTimeout(() => { if (pending) jump(); stop(); }, 600));
  }

  // Idle loops (CSS animations and GSAP loops) pause when their element is off-screen.
  function initLoopPausing() {
    const els = $$('[data-loop]');
    if (!('IntersectionObserver' in window) || !els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const el = en.target;
        el.classList.toggle('is-paused', !en.isIntersecting);
        (el._loops || []).forEach((t) => (en.isIntersecting ? t.play() : t.pause()));
      });
    }, { rootMargin: '80px' });
    els.forEach((el) => io.observe(el));
  }

  // "Best experienced on desktop" bottom sheet (DESIGN.md §7): phones only, after the hero
  // has loaded, never blocking. "Continue here" dismisses it for the rest of the session.
  function initMobileSheet() {
    const sheet = $('[data-sheet]');
    if (!sheet || !window.matchMedia(MOBILE).matches) return;
    const KEY = 'si-sheet-dismissed';
    try { if (sessionStorage.getItem(KEY) === '1') return; } catch (_) { /* storage blocked: show it */ }
    const close = () => {
      try { sessionStorage.setItem(KEY, '1'); } catch (_) { /* ignore */ }
      if (motion) gsap.to(sheet, { yPercent: 110, duration: 0.5, ease: 'power3.in', onComplete: () => { sheet.hidden = true; } });
      else sheet.hidden = true;
    };
    $('[data-sheet-close]', sheet).addEventListener('click', close);
    setTimeout(() => {
      if (document.documentElement.classList.contains('pj-open')) return;
      sheet.hidden = false;
      if (motion) gsap.fromTo(sheet, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: EASE });
    }, motion ? 2600 : 1000);  // the hero greeting finishes at ~2.4s
  }

  /* ========================================================================
     Project overlay (DESIGN.md §8)
     Cards link to the overlay address (#/work/<slug>): a plain click opens the
     case study inside the homepage, a new tab opens it through the deep link.
     No card links to the old Framer pages.
     ======================================================================== */
  function initProjects() {
    const root = $('[data-pj]');
    if (!root) return;
    const panel = $('[data-pj-panel]', root);
    const scrim = $('[data-pj-scrim]', root);
    const bar = $('[data-pj-bar]', root);
    const barTitle = $('[data-pj-bar-title]', root);
    const article = $('[data-pj-article]', root);
    const titleEl = $('[data-pj-title]', root);
    const tagsEl = $('[data-pj-tags]', root);
    const content = $('[data-pj-content]', root);
    const numEl = $('[data-pj-num]', root);
    const leadEl = $('[data-pj-lead]', root);
    const progress = $('[data-pj-progress]', root);
    const nextLink = $('[data-pj-next]', root);
    const nextName = $('[data-pj-next-name]', root);
    const closeBtn = $('[data-pj-close]', root);
    const backBtn = $('[data-pj-back]', root);
    const pageTitle = document.title;

    // Project list in card order, read from the cards themselves.
    const projects = [];
    $$('a[data-project]').forEach((a) => {
      const slug = a.dataset.project;
      if (projects.some((p) => p.slug === slug)) return;
      projects.push({
        slug,
        href: a.getAttribute('href'),
        title: ($('h3', a) || a).textContent.trim(),
        // Homepage card copy (not project content): the one-line intro shown under the overlay title.
        lead: ($('.work-line', a) || $(':scope > p', a) || { textContent: '' }).textContent.trim(),
        tags: $$('.tags li', a).map((li) => li.textContent.trim()),
        card: a,
      });
    });
    const bySlug = (slug) => projects.find((p) => p.slug === slug);
    const slugFromHref = (href) => {
      const m = (href || '').match(/(?:^|\/)([a-z-]+?)(?:\.html)?(?:[?#].*)?$/);
      return m && bySlug(m[1]) ? m[1] : null;
    };

    // Content lives in data/projects/<slug>.json, generated from the original page by
    // tools/extract-projects.js. Loaded on demand and cached.
    const loading = {};
    const load = (slug) => {
      if (!loading[slug]) {
        loading[slug] = fetch(`data/projects/${slug}.json`)
          .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
          .catch((err) => { delete loading[slug]; throw err; });
      }
      return loading[slug];
    };

    // Blocks → DOM. Text blocks are grouped into a readable column (.pj-text, ~760px);
    // media sit wider. Inline html comes from the extractor (only <strong> <em> <a> <br>).
    const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
    const TEXT = new Set(['heading', 'paragraph', 'list']);
    const renderBlock = (b) => {
      switch (b.type) {
        case 'heading': return el(['h3', 'h4', 'h5'][b.level - 1] || 'h5', `pj-h${b.level}`, b.html);
        case 'paragraph': return el('p', b.strong ? 'pj-strong' : 'pj-p', b.html);
        case 'list': {
          const list = el(b.ordered ? 'ol' : 'ul');
          b.items.forEach((h) => list.appendChild(el('li', null, h)));
          return list;
        }
        case 'image': {
          const f = el('figure', `pj-media${b.cls ? ` ${b.cls}` : ''}`);
          const img = el('img');
          img.src = SWAP[b.src] || b.src; img.alt = b.alt || '';
          if (b.width && b.height) { img.width = b.width; img.height = b.height; }
          // Section screenshots are 2x: show them at the size they had on the original page.
          if (b.snapshot) { f.classList.add('pj-shot'); img.style.maxWidth = `${b.width / 2}px`; }
          img.loading = 'lazy'; img.decoding = 'async';
          f.appendChild(img);
          return f;
        }
        case 'video': {
          const f = el('figure', `pj-media${b.cls ? ` ${b.cls}` : ''}`);
          const v = el('video');
          v.src = b.src; v.playsInline = true; v.preload = 'metadata';
          v.muted = !!b.muted; v.loop = !!b.loop; v.controls = !b.autoplay;
          if (b.autoplay) { v.autoplay = !reduceMotion; v.setAttribute('aria-hidden', 'true'); }
          f.appendChild(v);
          return f;
        }
        case 'embed': {
          const f = el('figure', 'pj-media pj-embed');
          const i = el('iframe');
          i.src = b.src; i.loading = 'lazy'; i.title = 'Embedded video';
          i.allow = 'autoplay; fullscreen; picture-in-picture'; i.allowFullscreen = true;
          const a = el('a', 'pj-embed-link', 'Open video ↗');
          a.href = b.src; a.target = '_blank'; a.rel = 'noopener';
          f.append(i, a);
          return f;
        }
        case 'svg': {
          const f = el('figure', `pj-media pj-svg${b.width < 120 ? ' pj-icon' : ''}`, b.markup);
          f.style.setProperty('--w', `${b.width}px`);
          f.setAttribute('aria-hidden', 'true');
          return f;
        }
        case 'row': {
          const row = el('div', `pj-row${b.cls ? ` ${b.cls}` : ''}`);
          // A section laid out as columns that opens with its own top heading (Challenge, Goals,
          // Design Process…) reads line by line instead: same blocks, same order, stacked.
          const first = b.columns[0] || [];
          if (b.columns.length >= 3 && first.length === 1 && first[0].type === 'heading' && first[0].level === 1) {
            row.classList.add('pj-stack');
          }
          // A number split from its unit ("90" | "%", "130" | "B") stays on one line.
          const tiny = (col) => col.length === 1 && col[0].type === 'heading' && col[0].html.replace(/<[^>]+>/g, '').trim().length <= 4;
          if (b.columns.length > 1 && b.columns.every(tiny)) row.classList.add('pj-inline');
          b.columns.forEach((col) => { const c = el('div', 'pj-col'); renderBlocks(col, c); row.appendChild(c); });
          return row;
        }
        default: return null;
      }
    };
    // Blocks left out of the overlay by request; the JSON stays as extracted. Path: block / column / item.
    // Links turned back into plain text by request (link text, exact). The JSON stays as extracted.
    const UNLINK = {
      'soundcloud-ds': ['Solo'], // pointed at an unrelated LinkedIn profile
    };
    const HIDDEN = {
      'cura-collective': ['17/1/0', '17/1/1'], // duplicate step-3 image and its stray TactiQuest caption
      fortuna: ['3'], // image above the video, removed by request
      dumbputer: ['10/1/0', '10/1/1', '17/0/1', '17/1/1'], // duplicate Design Principle image + caption; stray TactiQuest captions
      'soundcloud-ds': ['7/1/0', '17/1/0', '35/1/0', '46/1/0', '7/0/2', '17/0/1', '35/0/1', '46/0/1'], // logo images beside the type specimens, and the specimens' "SoundCloud Design System" labels, removed by request
    };
    // Per-block layout tweaks by request (block index → extra class on its figure).
    // Images shown as an edited copy, wherever they sit (new files; the originals stay).
    const SWAP = {
      // TactiQuest interviews: Chokchey's player card without the white margin and the "4 Cappai Chokchey" name band.
      'images/projects/tactiquest/n9dRMJotNJzPp8oz5psZq3TETpg.jpg': 'images/projects/tactiquest-overlay/chokchey-card.jpg',
    };
    // Links the extractor lost: on the original page the whole entry (text + arrow) was one link (by request).
    const RELINK = {
      tactiquest: [['UX Design Award 2026, Nominated', 'https://ux-design-awards.com/winners/2026-1-tactiquest']],
    };
    // Quotes set in roman where their neighbours are italic: wrapped in <em> to match (by request).
    const ITALIC = {
      tactiquest: [
        '“Parents can either be great or they can be a pain in the a**.”',
        '“Coaches knew about football, but they don’t know about education, so they don’t know how to teach.”',
      ],
    };
    const TWEAKS = {
      // Key Learnings video: fixed 540px height, cropped to the slot machine (new file; the original stays).
      fortuna: { 14: { cls: 'pj-h540', src: 'videos/projects/fortuna/fortuna-slot-machine.mp4' } },
      // Phosphor icon grids: the row is stacked so the two grids get the full width (bigger), size chart below.
      'soundcloud-ds': { 31: { cls: 'pj-split-stack' } },
      // Logo iterations: the middle panel (20 coloured tiles with numbered logos) was built from shapes the
      // extractor can't read, so only its numbers came through. `cols` swaps that column for a 4x capture of
      // the panel from the original page (new file; the page itself stays as it is).
      // Interview personas: one 4:5 portrait frame for all four photos (by request; see .pj-personas).
      // Coaches row above it: square frame, like Russ, Megumi and Chris's photos (Enrico's was landscape).
      tactiquest: { 23: { cls: 'pj-personas pj-square' }, 24: { cls: 'pj-personas' } },
      docflix: { 25: { cols: { 1: [{ type: 'image', src: 'images/projects/docflix-overlay/logo-iterations.png', alt: 'Ten Docflix logo iterations, numbered 1 to 10, each on light and dark backgrounds', width: 309, height: 193 }] } } },
    };
    const prune = (slug, blocks) => {
      const hide = new Set(HIDDEN[slug] || []);
      const tweak = TWEAKS[slug] || {};
      blocks = blocks.map((b, i) => {
        if (!tweak[i]) return b;
        const { cols, ...rest } = tweak[i];
        const out = { ...b, ...rest };
        if (cols && b.columns) out.columns = b.columns.map((col, c) => cols[c] || col);
        return out;
      });
      if (!hide.size) return blocks;
      return blocks.filter((b, i) => !hide.has(`${i}`)).map((b) => {
        const i = blocks.indexOf(b);
        if (b.type !== 'row') return b;
        return { ...b, columns: b.columns.map((col, c) => col.filter((_, k) => !hide.has(`${i}/${c}/${k}`))) };
      });
    };
    const renderBlocks = (blocks, target) => {
      let text = null;
      blocks.forEach((b) => {
        const node = renderBlock(b);
        if (!node) return;
        if (TEXT.has(b.type)) {
          if (!text) { text = el('div', 'pj-text'); target.appendChild(text); }
          text.appendChild(node);
        } else { text = null; target.appendChild(node); }
      });
      target.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
    };

    // Gentle reveal for content blocks as they scroll into the panel (motion only).
    let revealIO = null;
    const revealContent = () => {
      if (revealIO) revealIO.disconnect();
      if (!motion || !('IntersectionObserver' in window)) return;
      const items = $$(':scope > *', content);
      gsap.set(items, { opacity: 0, y: 30 });
      revealIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          revealIO.unobserve(en.target);
          gsap.to(en.target, { opacity: 1, y: 0, duration: 0.9, ease: EASE, clearProps: 'transform' });
        });
      }, { root: panel, rootMargin: '0px 0px -8% 0px' });
      items.forEach((n) => revealIO.observe(n));
    };

    // The top heading level of each case study opens a numbered chapter (hairline + "01"),
    // like the homepage sections. Styling only: the heading text is untouched.
    const markSections = () => {
      const top = ['.pj-h1', '.pj-h2'].find((sel) => $(`:scope > .pj-text > ${sel}`, content));
      if (!top) return;
      // Stacked sections open with a top-level heading too, so they join the numbering.
      const sel = `:scope > .pj-text > ${top}` + (top === '.pj-h1' ? ', :scope > .pj-stack > .pj-col:first-child .pj-h1' : '');
      $$(sel, content).forEach((h, i) => {
        h.classList.add('pj-chapter');
        h.dataset.num = String(i + 1).padStart(2, '0');
      });
    };

    let current = null;
    let isOpen = false;
    let pushed = false;
    let returnFocus = null;
    let savedY = 0;

    const fill = (p) => {
      current = p;
      // Same heading pattern as the homepage: one highlighted word (the last), only when there is more than one.
      const words = p.title.split(' ');
      const last = words.pop();
      titleEl.textContent = words.length ? words.join(' ') + ' ' : last;
      if (words.length) {
        const hl = document.createElement('span');
        hl.className = 'accent';
        hl.textContent = last;
        titleEl.appendChild(hl);
      }
      numEl.textContent = String(projects.indexOf(p) + 1).padStart(2, '0');
      leadEl.textContent = p.lead;
      leadEl.hidden = !p.lead;
      progress.style.transform = 'scaleX(0)';
      barTitle.textContent = p.title;
      tagsEl.innerHTML = '';
      p.tags.forEach((t) => { const li = document.createElement('li'); li.textContent = t; tagsEl.appendChild(li); });
      const next = projects[(projects.indexOf(p) + 1) % projects.length];
      nextName.textContent = next.title;
      nextLink.setAttribute('href', next.href);
      nextLink.dataset.slug = next.slug;
      document.title = `${p.title} — Sahil Islam`;
      content.classList.add('is-loading');
      content.textContent = 'Loading case study…';
      panel.scrollTop = 0;
      bar.classList.remove('is-scrolled');
      load(p.slug).then((data) => {
        if (current !== p) return;
        content.classList.remove('is-loading');
        content.innerHTML = '';
        renderBlocks(prune(p.slug, data.blocks), content);
        // Title beside its details (TactiQuest, SoundCloud, Cura, Lume, KeyWe, Fortuna, Dumbputer): set the title on its
        // own line with the details below it, like Matchmaker (by request). Only the opening title row: a top-level row
        // whose first column is a lone big heading and whose second column holds the detail rows.
        $$(':scope > .pj-row', content).slice(0, 2).forEach((row) => {
          const [a, b] = row.children;
          if (row.children.length !== 2 || a.children.length !== 1 || !a.firstElementChild.matches('.pj-text')) return;
          const t = a.firstElementChild;
          if (t.children.length !== 1 || !t.firstElementChild.matches('.pj-h1')) return;
          if (!b.querySelector(':scope > .pj-row .pj-text > p.pj-strong:first-child')) return;
          row.replaceWith(t, ...b.children);
        });
        markSections();
        // Screen titles ("Onboarding Screens", "Get Inspired Page"...) come as separate one-item lists, so each would
        // read "1.". Mark them bold and number them in page order (by request). Most sit beside their text in a row;
        // in a case study that has those, a short standalone one-item list is a screen title too.
        const one = (ol) => ol.children.length === 1;
        const inRows = $$(':scope > .pj-row > .pj-col:first-child > .pj-text > ol:only-child', content).filter(one);
        const alone = inRows.length ? $$(':scope > .pj-text > ol', content).filter((ol) => one(ol) && ol.textContent.trim().length <= 40) : [];
        [...inRows, ...alone]
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          .forEach((ol, i) => { ol.start = i + 1; ol.classList.add('pj-screen-title'); });
        // Details (Role, Time, Tools, Team...): a column made only of bold lines, where the first
        // line is the label. Labels are set in regular weight, not bold (by request).
        $$('.pj-col > .pj-text:first-child', content)
          .filter((t) => t.children.length > 1 && [...t.children].every((c) => c.matches('p.pj-strong')))
          .forEach((t) => t.firstElementChild.classList.add('pj-meta-label'));
        // A lone bold line that heads a row of entries (TactiQuest's "Awards") is a label too.
        $$(':is(.pj-col, .pj-content) > .pj-text', content.parentNode)
          .filter((t) => t.children.length === 1 && t.firstElementChild.matches('p.pj-strong') && t.nextElementSibling && t.nextElementSibling.matches('.pj-row'))
          .forEach((t) => {
            t.firstElementChild.classList.add('pj-meta-label');
            // Its entries sit right under it, each with its link arrow right after the name (by request, with the title move).
            t.classList.add('pj-award-label');
            t.nextElementSibling.classList.add('pj-award');
          });
        (RELINK[p.slug] || []).forEach(([text, href]) => {
          const row = $$('.pj-row', content).find((r) => r.textContent.trim() === text);
          if (!row || row.querySelector('a')) return;
          const a = document.createElement('a');
          a.className = 'pj-entry-link'; a.href = href; a.target = '_blank'; a.rel = 'noopener';
          a.append(...row.children);
          row.append(a);
        });
        // A numbered list split by bullet points (TactiQuest "How to play") keeps counting
        // instead of restarting at 1 after each bullet group (by request).
        $$('ol', content).forEach((ol) => {
          let prev = ol.previousElementSibling;
          while (prev && prev.tagName === 'UL') prev = prev.previousElementSibling;
          if (prev && prev.tagName === 'OL') ol.start = (prev.start || 1) + prev.children.length;
        });
        (ITALIC[p.slug] || []).forEach((q) => {
          $$('.pj-p', content).forEach((el) => {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              if (n.nodeValue.trim() !== q || n.parentElement.closest('em, i')) continue;
              const em = document.createElement('em');
              n.replaceWith(em); em.append(n);
              break;
            }
          });
        });
        (UNLINK[p.slug] || []).forEach((t) => $$('a', content).filter((a) => a.textContent.trim() === t).forEach((a) => a.replaceWith(a.textContent)));
        // A stat whose label was set before its number (Docflix "EBITDA Margin Support" / "+0.5-1.5pp"):
        // put the number first, like the stats beside it (by request).
        $$('.pj-row', content).forEach((row) => {
          const cols = [...row.children];
          if (cols.length !== 2) return;
          const [a, z] = cols;
          const labelsOnly = $$('.pj-h1, .pj-h2', a).length === 0 && $$('.pj-h3', a).length > 0;
          const numberOnly = z.children.length === 1 && $$('.pj-h1', z).length === 1 && z.textContent.trim().length <= 12;
          if (labelsOnly && numberOnly) { row.prepend(z); row.classList.add("pj-stat-flipped"); }
        });
        const headerMedia = $(':scope > .pj-media', content); if (headerMedia) headerMedia.classList.add('pj-header-media');
        revealContent();
      }).catch(() => {
        if (current !== p) return;
        content.classList.remove('is-loading');
        content.innerHTML = '';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.textContent = 'Couldn’t load this case study — try again';
        b.addEventListener('click', () => { delete loading[p.slug]; fill(p); });
        content.appendChild(b);
      });
    };

    const open = (slug, { push = true, trigger = null } = {}) => {
      const p = bySlug(slug);
      if (!p) return;
      returnFocus = trigger || p.card;
      fill(p);
      if (push) { history.pushState({ pj: slug }, '', `#/work/${slug}`); pushed = true; }
      if (isOpen) return;
      isOpen = true;
      savedY = window.scrollY;
      root.hidden = false;
      document.documentElement.classList.add('pj-open');
      if (lenis) lenis.stop();
      if (motion) {
        gsap.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' });
        gsap.fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: 0.8, ease: EASE });
      }
      closeBtn.focus({ preventScroll: true });
    };

    const finishClose = () => {
      root.hidden = true;
      content.innerHTML = '';     // stops videos and embeds
      current = null;
      if (revealIO) revealIO.disconnect();
      document.documentElement.classList.remove('pj-open');
      document.title = pageTitle;
      // Back to exactly where the visitor was on the homepage.
      window.scrollTo(0, savedY);
      if (lenis) { lenis.scrollTo(savedY, { immediate: true, force: true }); lenis.start(); }
      if (returnFocus) returnFocus.focus({ preventScroll: true });
    };

    const close = ({ fromHistory = false, then = null } = {}) => {
      if (!isOpen) return;
      isOpen = false;
      if (!fromHistory) {
        if (pushed && history.state && history.state.pj) history.back();
        else history.replaceState(null, '', location.pathname + location.search);
      }
      pushed = false;
      const done = () => { finishClose(); if (then) then(); };
      if (motion) {
        gsap.to(scrim, { opacity: 0, duration: 0.6, ease: 'power2.in' });
        gsap.to(panel, { yPercent: 100, duration: 0.6, ease: 'expo.in', onComplete: done });
      } else done();
    };

    const goNext = (slug) => {
      const p = bySlug(slug);
      if (!p) return;
      history.replaceState({ pj: slug }, '', `#/work/${slug}`);
      if (motion) {
        gsap.to(article, {
          autoAlpha: 0, y: 24, duration: 0.3, ease: 'power2.in',
          onComplete: () => { fill(p); gsap.fromTo(article, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: EASE }); },
        });
      } else fill(p);
      closeBtn.focus({ preventScroll: true });
      returnFocus = p.card;
    };

    // Open from cards (plain left click only — new tab / modifier clicks follow the #/work/<slug> link).
    document.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // Cards are checked before defaultPrevented: a host page (an embed, a preview frame) may
      // already have cancelled the navigation to handle the link itself.
      const a = e.target.closest('a[data-project]');
      if (a) { e.preventDefault(); open(a.dataset.project, { trigger: a }); return; }
      // Links between case studies inside the overlay content
      if (e.defaultPrevented) return;
      const inner = isOpen && e.target.closest('.pj-content a[href]');
      if (inner) {
        const slug = slugFromHref(inner.getAttribute('href'));
        if (slug && !/^https?:/.test(inner.getAttribute('href'))) { e.preventDefault(); goNext(slug); }
      }
    });
    // Warm the content cache on hover/focus.
    $$('a[data-project]').forEach((a) => {
      const warm = () => load(a.dataset.project).catch(() => {});
      a.addEventListener('pointerenter', warm, { once: true });
      a.addEventListener('focus', warm, { once: true });
    });

    closeBtn.addEventListener('click', () => close());
    scrim.addEventListener('click', () => close());
    backBtn.addEventListener('click', () => close({ then: () => scrollToTarget($('#work'), { immediate: true }) }));
    nextLink.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      goNext(nextLink.dataset.slug);
    });
    panel.addEventListener('scroll', () => {
      bar.classList.toggle('is-scrolled', panel.scrollTop > 10);
      const max = panel.scrollHeight - panel.clientHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, panel.scrollTop / max) : 0})`;
    }, { passive: true });

    // Keyboard: Esc closes, Tab stays inside the dialog.
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = $$('a[href], button:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])', panel)
        .filter((el) => el.offsetParent !== null || el === closeBtn);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // Browser back/forward.
    window.addEventListener('popstate', (e) => {
      // A hand-edited hash also fires popstate (with no state): read the address too.
      const hm = location.hash.match(/^#(?:\/work\/|project-)([a-z-]+)$/);
      const slug = (e.state && e.state.pj) || (hm && bySlug(hm[1]) ? hm[1] : null);
      if (slug) { if (!isOpen || !current || current.slug !== slug) open(slug, { push: false }); pushed = true; }
      else if (isOpen) close({ fromHistory: true });
    });

    // The address bar edited by hand (or a link to #/work/<slug> on this page).
    window.addEventListener('hashchange', () => {
      const hm = location.hash.match(/^#(?:\/work\/|project-)([a-z-]+)$/);
      if (hm && bySlug(hm[1])) { if (!current || current.slug !== hm[1]) { open(hm[1], { push: false }); history.replaceState({ pj: hm[1] }, "", `#/work/${hm[1]}`); pushed = true; } }
      else if (isOpen && !location.hash) close({ fromHistory: true });
    });

    // Deep link: /#/work/matchmaker (old #project-matchmaker links still work)
    const m = location.hash.match(/^#(?:\/work\/|project-)([a-z-]+)$/);
    if (m && bySlug(m[1])) { history.replaceState({ pj: m[1] }, '', `#/work/${m[1]}`); open(m[1], { push: false }); }
  }

  /* ========================================================================
     Motion setup
     ======================================================================== */

  function initLenis(mm) {
    mm.add(DESKTOP, () => {
      lenis = new window.Lenis({ lerp: 0.1 });
      lenis.on('scroll', ScrollTrigger.update);
      const raf = (time) => lenis && lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      if (document.documentElement.classList.contains('pj-open')) lenis.stop();
      return () => { gsap.ticker.remove(raf); lenis.destroy(); lenis = null; };
    });
  }

  // Gentle stop (by request): when scrolling stops near the start of a section, settle exactly on it.
  // Desktop only (Lenis); phones and reduced motion use CSS proximity snapping. Created after every pin,
  // so each start already counts the pinned scroll distance above it.
  const SNAP_SECTIONS = '.hero, .touch, .systems, .years, .statement, .work, .explore, .cta, .about, .life, .footer';
  // The touch strip and the intro share one screen: the intro's min-height subtracts the strip's height.
  function initTouchHeight() {
    const strip = $('.touch');
    if (!strip) return;
    const set = () => document.documentElement.style.setProperty('--touch-h', `${strip.offsetHeight}px`);
    set();
    if ('ResizeObserver' in window) new ResizeObserver(set).observe(strip);
  }

  function initSectionSnap(mm) {
    mm.add(DESKTOP, () => {
      if (!lenis) return undefined;
      const points = $$(SNAP_SECTIONS).map((el) => ScrollTrigger.create({ trigger: el, start: 'top top' }));
      let timer = 0;
      const settle = () => {
        timer = 0;
        if (!lenis || lenis.isStopped || document.documentElement.classList.contains('pj-open')) return;
        const y = lenis.scroll;
        // The hero is pinned without spacing, so its trigger start is off: the page top stands in for it.
        let best = 0;
        points.forEach((p) => { if (Math.abs(p.start - y) < Math.abs(best - y)) best = p.start; });
        const d = Math.abs(best - y);
        if (d > 2 && d < window.innerHeight * 0.35) lenis.scrollTo(best, { duration: 0.8 });
      };
      // Lenis eases out with tiny steps for a long while: only real movement pushes the settle back.
      const onScroll = () => {
        if (timer && Math.abs(lenis.velocity) < 1.5) return;
        clearTimeout(timer); timer = setTimeout(settle, 160);
      };
      lenis.on('scroll', onScroll);
      return () => { clearTimeout(timer); points.forEach((p) => p.kill()); if (lenis) lenis.off('scroll', onScroll); };
    });
  }

  // Masked line reveal for [data-split] headings (one-shot on every screen size).
  function initSplitReveals(root) {
    $$('[data-split]', root).forEach((el) => {
      const split = SplitText.create(el, { type: 'lines', mask: 'lines' });
      gsap.from(split.lines, {
        yPercent: 100, duration: 1.1, ease: EASE, stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onComplete: () => split.revert(),   // natural text flow afterwards; resizing never breaks lines
      });
    });
  }

  function initSimpleReveals(root) {
    $$('[data-reveal]', root).forEach((el) => {
      gsap.from(el, {
        y: 30, opacity: 0, duration: 1, ease: EASE,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });
    $$('[data-stagger]', root).forEach((el) => {
      gsap.from(el.children, {
        y: 30, opacity: 0, duration: 0.9, ease: EASE, stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    });
  }

  // Reveals for one section. Called in page order (see boot) so ScrollTrigger
  // positions below pinned sections are measured correctly.
  function initReveals(selector) {
    const root = $(selector);
    if (!root) return;
    initSplitReveals(root);
    initSimpleReveals(root);
  }

  /* ---------- 2. Hero: multilingual greeting; pinned fade-away on desktop ---------- */
  function initHero(mm) {
    const hero = $('[data-hero]');
    const inner = $('[data-hero-inner]');
    const slot = $('[data-greet]');
    if (!hero || !slot) return;

    const words = ['Namaste.', 'Hola.', 'Ciao.', 'Hello,'];
    const setWord = (word) => {
      slot.innerHTML = '';
      return Array.from(word).map((ch) => {
        const span = document.createElement('span');
        span.className = 'greet-char';
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        slot.appendChild(span);
        return span;
      });
    };

    const name = $('.hero-name', hero);
    const nameSplit = SplitText.create(name, { type: 'lines', mask: 'lines' });
    const others = $$('[data-hero-item]', hero).filter((el) => el !== name);

    gsap.set(slot, { autoAlpha: 1 });
    gsap.set(others, { autoAlpha: 0, y: 24 });
    gsap.set(name, { autoAlpha: 1 });
    gsap.set(nameSplit.lines, { yPercent: 100 });

    const tl = gsap.timeline({ delay: 0.2 });
    words.forEach((word, i) => {
      const last = i === words.length - 1;
      tl.add(() => {
        const chars = setWord(word);
        gsap.fromTo(chars, { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: EASE, stagger: 0.04 });
      });
      tl.to({}, { duration: last ? 0.35 : 0.85 });
      if (!last) {
        tl.add(() => gsap.to($$('.greet-char', slot), { yPercent: -115, duration: 0.4, ease: 'power3.in', stagger: 0.04 }));
        tl.to({}, { duration: 0.45 });
      }
    });
    tl.to(nameSplit.lines, { yPercent: 0, duration: 1.1, ease: EASE }, '-=0.1');
    tl.to(others, { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.08 }, '-=0.8');
    tl.call(() => nameSplit.revert());

    // Impatient visitors: speed the intro up as soon as they scroll.
    const hurry = () => { if (tl.progress() < 1) tl.timeScale(4); };
    window.addEventListener('wheel', hurry, { once: true, passive: true });
    window.addEventListener('touchstart', hurry, { once: true, passive: true });
    window.addEventListener('keydown', hurry, { once: true });

    // Desktop: the hero scales/fades away while the next section rises over it.
    mm.add(DESKTOP, () => {
      gsap.to(inner, {
        scale: 0.88, yPercent: -8, autoAlpha: 0, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, pin: true, pinSpacing: false },
      });
    });
  }

  /* ---------- 4. Intro: words 20% → 100% opacity (scrubbed on desktop, one-shot on mobile) ---------- */
  function initWordReveal(mm) {
    $$('[data-word-reveal]').forEach((el) => {
      const split = SplitText.create(el, { type: 'words' });
      mm.add(DESKTOP, () => {
        gsap.fromTo(split.words, { opacity: 0.2 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'center 60%', scrub: true },
        });
      });
      mm.add(MOBILE, () => {
        gsap.fromTo(split.words, { opacity: 0.2 }, {
          opacity: 1, duration: 0.6, ease: 'power1.out', stagger: 0.04,
          scrollTrigger: { trigger: el, start: 'top 75%', once: true },
        });
      });
    });
  }

  /* ---------- 5. Systems: tokens → button → card → screen ---------- */
  function initSystems(mm) {
    const section = $('[data-systems]');
    if (!section) return;
    const stage = $('[data-stage]', section);
    const tokens = $$('[data-tok]', stage);
    const btn = $('[data-btn]', stage);
    const cardParts = $$('[data-card-part]', stage);
    const screen = $('[data-screen]', stage);
    const screenParts = $$('[data-screen-part]', stage);
    const steps = $$('.systems-steps li', section);
    const setStep = (i) => steps.forEach((s, n) => s.classList.toggle('is-active', n === i));
    const stepFor = (p) => (p < 0.42 ? 0 : p < 0.72 ? 1 : 2);

    const build = (spread) => {
      const w = () => stage.offsetWidth;
      const h = () => stage.offsetHeight;
      const spots = [
        [-0.95, -0.78], [0.6, -0.86], [-1.05, 0.05], [0.95, -0.3],
        [-0.75, 0.72], [0.8, 0.5], [0.05, -1.0], [0.25, 0.95],
      ];
      gsap.set(tokens, { xPercent: -50, yPercent: -50 });
      const btnPos = () => {
        const s = stage.getBoundingClientRect();
        const b = btn.getBoundingClientRect();
        return { x: b.left + b.width / 2 - (s.left + s.width / 2), y: b.top + b.height / 2 - (s.top + s.height / 2) };
      };

      const tl = gsap.timeline({ defaults: { ease: EASE_SCRUB } });
      tl.set(screen, { borderColor: 'rgba(23,23,26,0)', backgroundColor: 'rgba(251,248,242,0)', boxShadow: 'none' }, 0);
      tl.set(screenParts, { autoAlpha: 0 }, 0);
      tl.set(cardParts, { autoAlpha: 0 }, 0);
      tl.set(btn, { autoAlpha: 0, scale: 0.6 }, 0);

      // 1 — tokens fly in and settle into a loose cloud.
      tokens.forEach((t, i) => {
        const [fx, fy] = spots[i % spots.length];
        tl.fromTo(t,
          { x: () => fx * w() * 1.2, y: () => fy * h() * 0.9, autoAlpha: 0, rotation: (i % 2 ? 1 : -1) * 18, scale: 0.7 },
          { x: () => fx * w() * spread, y: () => fy * h() * spread * 0.9, autoAlpha: 1, rotation: (i % 2 ? 1 : -1) * 4, scale: 1, duration: 1, ease: EASE },
          i * 0.06);
      });
      tl.to({}, { duration: 0.5 });
      // 2 — tokens snap into the button.
      tl.addLabel('snap');
      tl.to(tokens, { x: () => btnPos().x, y: () => btnPos().y, rotation: 0, scale: 0.2, autoAlpha: 0, duration: 0.9, stagger: 0.04, ease: 'power3.in' }, 'snap');
      // The button lands while the last tokens are still arriving, so there's no empty beat between them.
      tl.to(btn, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'back.out(2.2)' }, 'snap+=0.55');
      tl.to({}, { duration: 0.4 });
      // 3 — the card builds around the button.
      tl.addLabel('card');
      tl.fromTo(cardParts[0], { autoAlpha: 0, scale: 0.85 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: EASE }, 'card');
      tl.fromTo(cardParts.slice(1), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.1, ease: EASE }, 'card+=0.2');
      tl.to({}, { duration: 0.4 });
      // 4 — the screen wraps the card.
      tl.addLabel('screen');
      tl.fromTo(screen, { scale: 1.12 },
        { scale: 1, borderColor: 'rgba(23,23,26,1)', backgroundColor: 'rgba(251,248,242,1)', boxShadow: '0 16px 30px -18px rgba(23,23,26,.5)', duration: 0.9, ease: EASE },
        'screen');
      tl.fromTo(screenParts, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.1, ease: EASE }, 'screen+=0.3');
      tl.to({}, { duration: 0.6 });
      tl.eventCallback('onUpdate', () => setStep(stepFor(tl.progress())));
      return tl;
    };

    // Desktop: pinned and scrubbed.
    mm.add(DESKTOP, () => {
      const tl = build(0.4);
      ScrollTrigger.create({
        animation: tl, trigger: section, start: 'top top', end: '+=260%',
        pin: true, scrub: true, invalidateOnRefresh: true,
      });
      return () => setStep(0);
    });
    // Mobile: scrubbed with the scroll like desktop (by request; an exception to the mobile one-shot rule), but not
    // pinned: the build runs while the stage crosses the screen, from its top at 80% of the screen to its bottom at
    // 55%, so each step happens where it can be seen. The timeline's time-0 sets don't render until it moves, so its
    // start state is set here too (the button used to show early).
    mm.add(MOBILE, () => {
      const tl = build(0.34).pause();
      gsap.set(screen, { borderColor: 'rgba(23,23,26,0)', backgroundColor: 'rgba(251,248,242,0)', boxShadow: 'none' });
      gsap.set([...screenParts, ...cardParts], { autoAlpha: 0 });
      gsap.set(btn, { autoAlpha: 0, scale: 0.6 });
      ScrollTrigger.create({
        animation: tl, trigger: stage, start: 'top 80%', end: 'bottom 55%',
        scrub: 0.5, invalidateOnRefresh: true,
      });
      return () => setStep(0);
    });
  }

  /* ---------- 6. Big number: counter ---------- */
  function initCounter(mm) {
    $$('[data-counter]').forEach((el) => {
      const to = parseFloat(el.dataset.to) || 0;
      const section = el.closest('section');
      const number = el.closest('.years-number');
      const state = { v: 0 };
      const render = () => { el.textContent = String(Math.round(state.v)); };
      mm.add(DESKTOP, () => {
        state.v = 0; render();
        gsap.to(state, { v: to, ease: 'none', onUpdate: render, scrollTrigger: { trigger: section, start: 'top 75%', end: 'center 55%', scrub: true } });
        gsap.from(number, { scale: 0.86, autoAlpha: 0.2, ease: 'none', scrollTrigger: { trigger: section, start: 'top 90%', end: 'center 55%', scrub: true } });
        return () => { state.v = to; render(); };
      });
      mm.add(MOBILE, () => {
        state.v = 0; render();
        gsap.to(state, { v: to, duration: 1.2, ease: 'power2.out', onUpdate: render, scrollTrigger: { trigger: section, start: 'top 75%', once: true } });
        gsap.from(number, { y: 30, autoAlpha: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: section, start: 'top 85%', once: true } });
        return () => { state.v = to; render(); };
      });
    });
  }

  /* ---------- 7. Manifesto ---------- */
  function initManifesto(mm) {
    const statements = $$('[data-statement]');
    const jokes = (st, tl, at) => {
      const messy = $('.messy', st);
      if (messy) {
        const chars = SplitText.create(messy, { type: 'chars', charsClass: 'm-char' }).chars;
        tl.to(chars, {
          rotation: (i) => [-9, 6, -4, 10, -7][i % 5],
          y: (i) => [-6, 4, -2, 6, -4][i % 5],
          duration: 0.6, ease: 'back.out(3)', stagger: 0.04,
        }, at);
      }
      const details = $('.details', st);
      if (details) tl.fromTo(details, { '--u': 0 }, { '--u': 1, duration: 0.6, ease: EASE }, at);
    };

    statements.forEach((st) => {
      const line = $('[data-lines]', st);
      const follow = $('[data-follow]', st);
      const index = $('.statement-index', st);
      const split = SplitText.create(line, { type: 'lines', mask: 'lines' });

      // Desktop: lines rise in while the statement scrolls into view, then it pins while the follow-up lands.
      mm.add(DESKTOP, () => {
        const enter = gsap.timeline({ scrollTrigger: { trigger: st, start: 'top 85%', end: 'top 15%', scrub: true } });
        enter.from(index, { autoAlpha: 0, y: 16, duration: 0.4, ease: EASE }, 0);
        enter.from(split.lines, { yPercent: 100, duration: 1, stagger: 0.18, ease: EASE }, 0.1);
        const hold = gsap.timeline({ scrollTrigger: { trigger: st, start: 'top top', end: '+=80%', pin: true, scrub: true } });
        hold.from(follow, { autoAlpha: 0, y: 30, duration: 0.6, ease: EASE }, 0);
        jokes(st, hold, 0.1);
        hold.to({}, { duration: 0.8 });
      });
      // Mobile: one-shot reveal, no pin.
      mm.add(MOBILE, () => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: st, start: 'top 75%', once: true } });
        tl.from(index, { autoAlpha: 0, y: 16, duration: 0.5, ease: EASE }, 0);
        tl.from(split.lines, { yPercent: 100, duration: 1, stagger: 0.1, ease: EASE }, 0.05);
        tl.from(follow, { autoAlpha: 0, y: 30, duration: 0.8, ease: EASE }, 0.5);
        jokes(st, tl, 0.7);
      });
    });
  }

  /* ---------- 9. Selected work: horizontal pinned track (desktop), stack (mobile) ---------- */
  function initWork(mm) {
    const section = $('[data-work]');
    const track = $('[data-work-track]');
    if (!section || !track) return;

    mm.add(DESKTOP, () => {
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -distance(), ease: 'none',
        scrollTrigger: {
          trigger: section, start: 'top top', end: () => '+=' + distance(),
          pin: true, scrub: true, invalidateOnRefresh: true,
        },
      });
      // Subtle parallax inside each image while the track moves.
      $$('.work-media img', track).forEach((img) => {
        gsap.set(img, { scale: 1.14 });
        gsap.fromTo(img, { xPercent: -6 }, {
          xPercent: 6, ease: 'none',
          scrollTrigger: { trigger: img.closest('.work-card'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
        });
      });
    });

    mm.add(MOBILE, () => {
      $$('.work-card, .work-intro, .work-outro', track).forEach((card) => {
        gsap.from(card, { y: 30, opacity: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: card, start: 'top 88%', once: true } });
      });
    });
  }

  /* ---------- 12. Life: chips pop in, gentle parallax on desktop ---------- */
  function initLife(mm) {
    const chips = $('[data-chips]');
    const photos = $('[data-photos]');
    if (chips) {
      gsap.from(chips.children, {
        scale: 0.4, opacity: 0, duration: 0.8, ease: 'back.out(2)', stagger: { each: 0.06, from: 'random' },
        scrollTrigger: { trigger: chips, start: 'top 88%', once: true },
      });
    }
    if (photos) {
      gsap.from(photos.children, {
        y: 30, opacity: 0, duration: 1, ease: EASE, stagger: 0.08,
        scrollTrigger: { trigger: photos, start: 'top 85%', once: true },
      });
    }
    mm.add(DESKTOP, () => {
      if (chips) {
        $$('[data-speed]', chips).forEach((chip) => {
          gsap.to(chip, {
            y: () => parseFloat(chip.dataset.speed) * -60, ease: 'none',
            scrollTrigger: { trigger: chips, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
      }
      if (photos) {
        $$('figure', photos).forEach((fig, i) => {
          gsap.to(fig, {
            yPercent: [-8, 6, -4][i % 3], ease: 'none',
            scrollTrigger: { trigger: photos, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
      }
    });
  }

  /* ---------- Life: interest chips can be dragged around (DESIGN.md §5) ---------- */
  function initChipDrag() {
    const list = $('[data-chips]');
    if (!list || !window.gsap) return;
    const area = list.closest('section') || document.body;
    list.classList.add('is-draggable');
    $$('li', list).forEach((chip) => {
      let sx = 0, sy = 0, ox = 0, oy = 0, id = null, box = null;
      const pos = { x: 0, y: 0 };
      chip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        id = e.pointerId;
        try { chip.setPointerCapture(id); } catch (_) { /* synthetic pointer: moves still reach the chip */ }
        // Once picked up, the chip leaves the scroll parallax and keeps its own position.
        gsap.getTweensOf(chip).forEach((t) => { if (t.scrollTrigger) { t.scrollTrigger.kill(); t.kill(); } });
        const cur = gsap.getProperty(chip, 'y');
        if (!chip._dragged) { pos.y = cur; chip._dragged = true; }
        sx = e.clientX; sy = e.clientY; ox = pos.x; oy = pos.y;
        const a = area.getBoundingClientRect(), r = chip.getBoundingClientRect();
        box = { l: a.left - r.left, r: a.right - r.right, t: a.top - r.top, b: a.bottom - r.bottom };
        chip.classList.add('is-dragging');
        gsap.to(chip, { scale: 1.08, rotate: gsap.utils.random(-6, 6), duration: 0.25, ease: 'power2.out' });
      });
      chip.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id) return;
        const dx = gsap.utils.clamp(box.l, box.r, e.clientX - sx);
        const dy = gsap.utils.clamp(box.t, box.b, e.clientY - sy);
        pos.x = ox + dx; pos.y = oy + dy;
        gsap.set(chip, { x: pos.x, y: pos.y });
      });
      const drop = (e) => {
        if (e.pointerId !== id) return;
        id = null;
        chip.classList.remove('is-dragging');
        gsap.to(chip, { scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(2)' });
      };
      chip.addEventListener('pointerup', drop);
      chip.addEventListener('pointercancel', drop);
    });
  }

  /* ---------- Custom cursor (desktop, fine pointer only) ---------- */
  function initCursor() {
    const el = $('[data-cursor-el]');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)').matches;
    if (!el || !fine) return;
    document.documentElement.classList.add('has-cursor');
    const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' });
    const darks = $$('.touch, .manifesto, .explore, .footer');
    let shown = false;
    window.addEventListener('pointermove', (e) => {
      if (!shown) { gsap.set(el, { x: e.clientX, y: e.clientY }); shown = true; }
      xTo(e.clientX); yTo(e.clientY);
      const over = document.elementFromPoint(e.clientX, e.clientY);
      el.classList.toggle('on-dark', !!over && darks.some((d) => d.contains(over)) && !el.classList.contains('is-view'));
      el.classList.toggle('is-hidden', !!over && !!over.closest('[data-pj]'));
    }, { passive: true });
    document.addEventListener('pointerleave', () => gsap.to(el, { autoAlpha: 0, duration: 0.2 }));
    document.addEventListener('pointerenter', () => gsap.to(el, { autoAlpha: 1, duration: 0.2 }));
    $$('[data-cursor="view"]').forEach((a) => {
      a.addEventListener('pointerenter', () => el.classList.add('is-view'));
      a.addEventListener('pointerleave', () => el.classList.remove('is-view'));
      a.addEventListener('click', () => el.classList.remove('is-view'));
    });
  }

  function refreshOnImageLoad() {
    let t;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150); };
    $$('main img').forEach((img) => { if (!img.complete) img.addEventListener('load', refresh, { once: true }); });
    window.addEventListener('load', refresh);
  }

  /* ========================================================================
     Boot
     ======================================================================== */
  function boot() {
    initCopyEmail();
    initMarquee();
    initLoopPausing();
    initHeader();
    initAnchors();
    initChipDrag();
    initTouchHeight();

    if (!motion) {
      // Static mode: no Lenis, no pins, no scrubs, no loops. Show the final hero greeting.
      const slot = $('[data-greet]');
      if (slot) slot.textContent = 'Hello,';
      initProjects();
      initMobileSheet();
      scrollToHashOnLoad();
      return;
    }

    gsap.registerPlugin(ScrollTrigger, SplitText);
    gsap.defaults({ ease: EASE, duration: 1 });
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    const mm = gsap.matchMedia();
    initLenis(mm);

    // Create ScrollTriggers in the order they appear on the page.
    initHero(mm);
    initReveals('.touch');
    initWordReveal(mm);
    initSystems(mm);
    initCounter(mm);
    initReveals('.years');
    initManifesto(mm);
    initReveals('.cta');
    initWork(mm);
    initReveals('.explore');
    initReveals('.about');
    initReveals('.life');
    initLife(mm);
    initReveals('.footer');
    initSectionSnap(mm);
    initCursor();
    refreshOnImageLoad();

    ScrollTrigger.refresh();
    initProjects();
    initMobileSheet();
    scrollToHashOnLoad();
  }

  const start = () => {
    // Wait for web fonts so SplitText measures the real lines.
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(boot);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
