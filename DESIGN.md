# DESIGN.md — Sahil Islam Portfolio

The single source of truth for how the portfolio looks, moves and behaves.
Every new section, overlay, illustration or component must follow this file.
If something you need isn't covered here, pick the closest existing pattern, then add it to this file and tell me.

---

## 1. Direction: "Shoreline"

Warm sand base, near-black ink type, one periwinkle accent. Calm, confident, a bit playful.
The name Sahil means "shore", so the shoreline idea (sand, tide, waves, calm water) is the brand's quiet metaphor. Use it lightly; it is a theme, not decoration everywhere.

**Personality:** clear > clever · generous whitespace · big confident type · small moments of play · nothing noisy.

---

## 2. Colour tokens

Defined in `:root` in `css/home.css`. Always use the variable, never a raw hex.

| Token | Value | Use |
|---|---|---|
| `--sand` | `#F4EDE1` | Page background, text on dark |
| `--sand-2` | `#ECE3D3` | Alternate section background (About), image placeholders |
| `--sand-3` | `#E2D6C2` | Subtle fills, skeleton lines, borders on sand-2 |
| `--mat` | `#FFF8EA` | Case-study image mat only (the original site’s page cream) *(added, by request)* |
| `--ink` | `#17171A` | Body text, dark sections (touch strip, manifesto, Explorations *(added, by request)*, footer), primary buttons |
| `--ink-2` | `#26262B` | Secondary body text on sand |
| `--muted` | `#6B6760` | Labels, captions, meta text |
| `--line` | `rgba(23,23,26,.14)` | Hairlines, pill borders, dividers |
| `--accent` | `#5B74F0` | The one accent: highlights, links on hover, progress, focus ring |
| `--accent-on-dark` | `#8A9CF7` | Accent on `--ink` backgrounds (contrast-safe) |

Fixed extras (don't add more without updating this file):
- Status green `#2FB463` (availability dot only)
- Accent hover `#4A62E0` (accent button hover only)
- Card / chip white `#fff`, phone screen `#FBF8F2`

**Rules**
- One accent only. Never introduce a second brand colour.
- On dark (`--ink`) surfaces, text is `--sand`, muted text is `rgba(244,237,225,.55–.72)`, accent is `--accent-on-dark`.
- Text contrast must meet WCAG AA (4.5:1 body, 3:1 large display text).
- Illustrations use only: sand / sand-2 / sand-3, ink, muted, accent, accent-on-dark, and white. For water, use tints of accent (`color-mix(in srgb, var(--accent) 20–60%, var(--sand))`).

---

## 3. Typography

Self-hosted in `fonts/`, declared in `css/fonts.css`.

| Role | Font | Weights | Token |
|---|---|---|---|
| Display / headings | **Clash Display** | 500, 600, 700 | `--font-display` |
| Text / UI | **Switzer** | 400, 500, 600, 700 | `--font-text` |
| Code / token labels | `ui-monospace, "SF Mono", Menlo` | — | inline only |

**Type scale** (fluid, always `clamp()`):

| Style | Size | Font / weight | Line-height | Tracking |
|---|---|---|---|---|
| Hero name | `clamp(72px, 15.5vw, 236px)` | Display 600 | .92 | -.035em |
| Display XL (statements, footer) | `clamp(48px, 8.6vw, 140px)` to `clamp(60px, 11.5vw, 190px)` | Display 600 | .98 | -.02em |
| Big number ("4+ years.") | 208px at 1024, 232px at 1280, 260px at 1440, 300px at 1920 and up (linear between); below 1024 `clamp(56px, 20.3125vw, 208px)` *(updated, by request)* | Display 600 | .85 | -.05em |
| Section title | `clamp(40px, 6vw, 88px)`, max-width 16ch | Display 600 | .98 | -.02em |
| About headline | `clamp(36px, 4.8vw, 72px)`, max-width 22ch *(added, by request)* | Display 600 | .98 | -.02em |
| Large lead (intro) | `clamp(24px, calc(2.5vw + 2px), 38px)`, max-width 34ch *(updated: smaller, then body font, then 2px larger, by request)* | Text 400 | 1.35 | -.01em |
| Card title | `clamp(30px, 3vw, 44px)` (work) / 26px (explore) | Display 600 | 1.05 | -.02em |
| Column title | 22px | Display 500 | — | -.01em |
| Body large | 18px | Text 400 | 1.55 | — |
| Body | 17px desktop / 16px mobile | Text 400 | 1.55 | — |
| Small / meta | 15px | Text 400–500 | — | — |
| Label (eyebrow) | 13px, UPPERCASE | Text 500 | — | .08em |
| Tag / chip | 12.5px | Text 400 | 1 | — |

**Rules**
- Headings are Clash Display; everything else is Switzer. Never mix in a third family.
- Keep line lengths readable: body 40–55ch, statements 12–16ch.
- Highlight one word per heading at most (accent colour, outline, underline). Never more.
- Sentence case everywhere except labels (uppercase).
- Transliterations: neither font has the dot-below letters (ḥ, ṣ…). Write the base letter in a `.db` span that draws the dot with `::after` (a `currentColor` circle under the letter) and keep the real spelling for screen readers in `aria-label`/`.visually-hidden`. Never fall back to another font. *(added)*

---

## 4. Spacing, layout & shape

| Token | Value |
|---|---|
| `--pad` (page gutter) | `clamp(20px, 4vw, 56px)` |
| `--maxw` (container) | `1320px` |
| `--header-h` | `72px` desktop / `64px` mobile |
| `--radius` (large cards, sections) | `20px` |
| Medium radius (explore cards, photos) | `14–16px` |
| Small radius (tokens, chips in UI) | `10–12px` |
| Pills / buttons | `999px` |

- Section vertical padding: `clamp(100px, 16vh, 180px)`.
- **Full-screen sections** *(added, by request)*: every homepage section (hero, the touch strip and intro together, systems, 4+ years, each manifesto statement, Selected work, Explorations, Work with me, About, Life, footer) is at least one screen tall (`min-height: 100svh`), its content centred vertically (`display: grid; grid-template-columns: minmax(0, 1fr); align-content: center`). Taller sections simply grow. The footer's link bar sits at the foot of the screen. This applies on phones too, including the manifesto statements. The "Get in touch" strip keeps its own slim height and shares one screen with the intro below it: the intro's min-height is `100svh` minus the strip's height (`--touch-h`, measured in JS), and the page settles on the strip's top, not the intro's *(updated, by request)*.
- **Gentle stop** *(added, by request)*: when scrolling stops within 35% of a screen of a section's start, the page settles exactly on that start. Desktop (Lenis): ~0.16s after real movement ends, `lenis.scrollTo(start, { duration: 0.8 })`, using `top top` ScrollTriggers created after every pin, so pinned scroll distance is counted. Phones and reduced motion: native `scroll-snap-type: y proximity` with `scroll-snap-align: start` on each section. Inside a long pinned or tall section, scrolling stays free. The intro word scrub ends when the text's centre reaches 60% of the screen, so the words are fully dark by the time that section settles.
- Gaps follow an 8px rhythm: 8 · 12 · 16 · 20 · 24 · 28 · 32 · 40 · 48 · 72.
- Content sits in `.container` (max 1320px, centred, side padding `--pad`).
- Dark sections (touch strip, Explorations, footer) open with a rounded top edge: `border-radius: var(--radius) var(--radius) 0 0`.
- The "Work with me" call to action sits after all the projects (after Explorations, before About). It has the standard section padding, since Explorations above it is a dark section *(added, by request)*. On the dark Explorations section, labels are sand at 60%, card text sand at 75%, tag pills have a white 18% border, and image placeholders use `--ink-2`.
- **Award sticker** *(added, by request)*: the official UX Design Awards "nominated 2026" badge, as supplied (dark version, `images/awards/ux-design-awards-nominated-2026.png`, 240×366), never redrawn or recoloured. It sits flush in the thumbnail's top-right corner like a tag (no gap; the thumbnail's own rounded corner clips it), 76px wide, only its bottom-left corner rounded (10px), soft drop shadow *(updated, by request)*. It's decorative (`alt=""`, `aria-hidden`); the same fact stays in the card's tags for screen readers. Used on TactiQuest.
- Shadows are soft and low: `0 10–16px 24–30px -12 to -18px rgba(23,23,26,.25–.5)`. No hard drop shadows.

---

## 5. Components (reuse, don't reinvent)

| Component | Class | Notes |
|---|---|---|
| Primary button | `.btn` | Ink pill, 52px tall, lifts 2px on hover |
| Small button | `.btn.btn-small` | 40px, used in header |
| Accent button | `.btn.btn-accent` | Main CTA only (one per view) |
| Brand mark | `.brand-mark` | "SI" in Display 600, 16px, sand on a 40px `--ink` square with 11px corners; on dark sections the square turns sand with ink letters; tilts -8deg on hover. The browser tab icon is the same "SI" box, inline in `index.html` *(restored, by request: the Fondamento monogram and its tab icon files were removed)* |
| Label / eyebrow | `.label` | Uppercase 13px muted, above every section title (not the hero, which opens straight on "Hello, I’m Sahil." *(updated, by request: the "Portfolio — 2026" eyebrow was removed)*) |
| Tags | `ul.tags > li` | Outline pills, 12.5px |
| Pills (toolkit) | `ul.pills > li` | Sand fill + hairline |
| Chips (interests) | `ul.chips > li` | White, soft shadow, gentle bob. Can be dragged anywhere inside the Life section and stay where dropped (picked up: scale 1.08, small tilt, bigger shadow; dropped: springs back to scale 1 with `back.out`). Pointer only, no keyboard role: decoration, the list still reads normally. *(added)* A faint hint sits under them, "Psst, these move. Try dragging one." (14px, ink at 45% opacity), shown only when dragging works. *(added, by request)* |
| Copy email | `button.copy-email[data-copy]` | Underline on hover, "Click to copy" → "Copied!" (accent) |
| Work card | `article.work-card` | 3:2 media, radius 20, image scale 1.06 on hover, "View case study →" |
| Explore card | `a.ex-card` | 4:3 media, radius 16 |
| Timeline row | `ol.timeline > li` | 2-col grid (when / role + where), hairlines |
| Status pill | `.status-pill` | Pulsing green dot, no outline *(updated, by request)* |
| Custom cursor | `.cursor` | Desktop fine-pointer only; grows to "View" over `[data-cursor="view"]` |

New components should be built from these tokens and match their radius, border and shadow language.

---

## 6. Motion

Libraries: **GSAP + ScrollTrigger + SplitText**, **Lenis** for smooth scroll (desktop only).

| Token | Value |
|---|---|
| Ease (CSS) | `--ease: cubic-bezier(.16, 1, .3, 1)` |
| Ease (GSAP) | `expo.out` (entrances), `power2.inOut` (scrubs), `sine.inOut` (idle loops) |
| Durations | Micro 0.3s · UI 0.5–0.6s · Reveals 0.8–1.2s · Idle loops 2–6s |
| Stagger | 0.04–0.08s (chars/words), 0.08–0.12s (cards) |

**Patterns**
- **Line reveal:** SplitText `lines` with mask, `yPercent: 100 → 0`, expo.out, ~1s.
- **Word scrub:** words go from 0.2 → 1 opacity tied to scroll.
- **Stagger in:** cards/pills fade + `y: 30 → 0`.
- **Pinning:** only for hero, systems, manifesto and horizontal work. Everything else uses simple reveals.
- **Idle loops** (bob, wave, pulse) are subtle: max 6px translate, never distracting from reading.

**Rules**
- Animate only `transform` and `opacity` (plus SVG attributes for illustrations).
- Every animation must have a purpose: reveal hierarchy, show cause and effect, or add one moment of delight per section.
- Pause loops when off-screen (IntersectionObserver).
- `prefers-reduced-motion`: no Lenis, no pinning, no scrubbing, no loops; everything visible and static.

---

## 7. Responsive

| Breakpoint | Behaviour |
|---|---|
| ≥ 1100px | Full desktop layout |
| ≤ 1100px | Explore grid → 2 columns, tighter nav |
| ≤ 900px | Systems, About, Life → single column; status pill shows "Open to work" |
| ≤ 767px (mobile) | Nav hidden, header 64px, body 16px, explore → 1 column, work → vertical stack |
| Phone held sideways: height ≤ 500px **and** `pointer: coarse` | Same as mobile (no pins, no Lenis, no horizontal track). Query: `(max-width: 767px), (max-height: 500px) and (pointer: coarse)` in both CSS and JS. *(added)* |

**Mobile rules (< 768px)**
- No Lenis (native scroll), no pinned sections, no horizontal track, no custom cursor.
- Scrubbed sequences become simple one-shot reveals or static final states.
- Exception: the systems build (tokens → button → card → screen, step labels in sync) is scrubbed with the scroll on phones too, like desktop, but not pinned: it runs while the stage crosses the screen (stage top at 80% of the screen → stage bottom at 55%, `scrub: 0.5`), and its start state is set up front so nothing shows early *(updated, by request: overrides the one-shot rule above for this section)*.
- Tap targets ≥ 44 × 44px. No hover-only information.
- Test at 360, 390, 414, 768 (portrait and landscape). No horizontal overflow ever.
- "Best on desktop" notice: a dismissible bottom sheet (sand background, ink text, radius 20 top corners, `.btn` "Continue here"), shown once per session, never a blocking wall.
  - Copy: "This site is best experienced on desktop." + "Continue here". Title Display 500, 18px. *(added)*
  - Appears after the hero greeting has played (~2.6s). Stacked under 520px wide, one compact row from 520px (so it covers little on phones held sideways). *(added)*
  - Only "Continue here" dismisses it; the dismissal is kept in `sessionStorage` (wrapped in try/catch). *(added)*

---

## 8. Project overlay

Projects open inside the homepage, not on a separate page.

- **Surface:** full-screen, `--sand` background, own scroll container; dark scrim `rgba(23,23,26,.5)` behind during the transition.
- **Header bar:** sticky, 64–72px, project title (Display 600, 20–24px) left, close button right (44px circle, ink, "×"). Turns translucent sand with blur on scroll, same as the site header. A 2px accent reading-progress line runs along its bottom edge. *(added)*
- **Hero:** label "Case study · NN" (the card's number), project title as a section title (last word in accent when the title has more than one word), then a hairline and a row with the card's one-line intro (Display 500, `clamp(22px, 2.2vw, 30px)`) and the tags. No cover image (removed by request): the case study's own content follows. The intro line is homepage card copy, not project content. *(added)*
- **Body:** text and images share one 1100px column, edge to edge *(updated by request: this overrides the 40–55ch line-length rule in §3 for case-study text)*, the header image (the first image) keeps radius 20 and is always shown full column width in a 16:9 frame (`object-fit: cover`, centred), so every case study opens the same way; Matchmaker's 4:3 cover is trimmed a little top and bottom to fit *(added, by request)*; every other image, video and embed has square corners, radius 0 *(updated by request)*; every image and video fits the screen height (`max-height: 100svh − 140px`, scaled whole and centred, never cropped), and full-width media sit on a cream mat (`--mat: #FFF8EA`, the original site's page colour, padding `clamp(16px, 4vw, 56px)`) so they don't look cut off *(added, by request)*, 48–72px vertical rhythm between blocks.
- **Content is never edited:** same words, same order, same images as the original project page. Only styling changes.
- **Footer of overlay:** a dark closing block like the site footer (`--ink`, rounded top, Display XL "Next project →" with the arrow in `--accent-on-dark`, and "Back to all work" as a sand `.btn`). *(added)*
- **Chapters:** the top heading level of each case study (h1, or h2 if there is no h1) opens a chapter: hairline above, a small accent number ("01", "02"…) in label style, 72–120px above. Styling only, the heading text is unchanged. *(added)*
- **Motion:** card image expands into the overlay hero (FLIP), or the overlay slides up 100% → 0 at 0.8s expo.out; close reverses it.
- **A11y:** `role="dialog"`, `aria-modal="true"`, focus trap, Esc closes, back button closes, focus returns to the card.
- **URL:** `/#/work/<slug>` (shareable; opening it loads the homepage with the overlay open). Old `#project-<slug>` links still work. *(added)*
- **Content source:** `data/projects/<slug>.json`, generated by `tools/extract-projects.js` from the original page; images are copied to `images/projects/<slug>/`. Never edit the JSON by hand. *(added)*
- **Block styles:** text column max 1100px, same as images *(updated)*; h1/h2/h3 from the page map to `.pj-h1` (Section-title family, `clamp(32px, 4vw, 56px)`), `.pj-h2` (`clamp(26px, 2.8vw, 36px)`), `.pj-h3` (Column title, 22px); body is Body large (18px). Side-by-side content becomes `.pj-row` (auto-fit columns, min 220px). A row of 3+ columns that opens with its own top heading (Challenge, Goals, Design Process…) is stacked line by line instead (`.pj-stack`, same blocks in the same order) and counts as a numbered chapter *(added, by request)*. Screen titles (a one-item list beside its text, e.g. "Onboarding Screens", or a short standalone one in a case study that has those, e.g. "Get Inspired Page") use the Column title style in Display 600 and are numbered in order through the case study (1. Onboarding Screens, 2. Homepage Screens…) *(added, by request)*. A stat whose label comes before its number is flipped so the number sits on top, like its neighbours *(added, by request)*. A row made only of tiny headings (a number and its unit, e.g. "90" + "%") stays on one line (`.pj-inline`) *(added)*. Single blocks can be left out of the overlay by request through the `HIDDEN` list in `js/home.js`, and single media can get a layout tweak through `TWEAKS` (e.g. `.pj-h540`: fixed 540px height, natural width, centred — `.pj-split-stack`: a row's columns stacked full width, used to show the SoundCloud icon grids bigger, with the size chart below them left aligned at 1.5x; used for the portrait Fortuna video, which also points to a cropped copy, `videos/projects/fortuna/fortuna-slot-machine.mp4`, framed on the slot machine; the original file stays; `cols` swaps one column of a row, used for the Docflix logo iterations, whose middle panel of 20 numbered logo tiles was built from shapes the extractor can't read, so it is shown as a 4x capture of that panel from the original page, `images/projects/docflix-overlay/logo-iterations.png` *(added, by request)*; `.pj-personas`: the TactiQuest interview photos all sit in one 4:5 portrait frame, `object-fit: cover`, focused a little above centre on the faces *(added, by request)*; the coaches row above it (Russ, Megumi, Enrico, Chris) uses the same rule in a square frame, `.pj-personas.pj-square`, since three of its four photos are square *(added, by request)*; `SWAP` shows an image as an edited copy wherever it sits, used for Chokchey's player card cropped to the card without its white margin and name band, `images/projects/tactiquest-overlay/chokchey-card.jpg` *(added, by request)*); links can be turned back into plain text through `UNLINK`; a quote set in roman where its neighbours are italic is wrapped in italics through `ITALIC`, used for the two TactiQuest "Communication Gap" interview quotes *(added, by request)*; a numbered list broken up by bullet points keeps counting (the next part starts where the last one ended, e.g. TactiQuest "How to play" runs 1 to 8) instead of restarting at 1, with 1.75em of space before each step, and before the text that follows the last step, while its own bullets stay close under it *(added, by request)*; bullet points are evenly spaced (.5em apart) whether the page split them into one list or several *(added, by request)*; the extracted JSON is never edited *(added)*. In the details block (Role, Time/Course, Tools, Team…) the labels are regular weight (400) and the values stay bold (600) *(added, by request)*. Every case study opens the same way: the project title on its own line (a numbered chapter), then the details in a two-column grid below it, as on Matchmaker; pages that set the title beside the details (TactiQuest, SoundCloud, Cura Collective, Lume, KeyWe, Fortuna, Dumbputer) are rearranged to this when the overlay renders. TactiQuest's Awards entry sits right under its label with its link arrow right after the name, and the whole entry links to its award page in a new tab, as on the original (restored through `RELINK` in `js/home.js`; the name is blue and underlined like the other case-study links (`--accent`), the underline thickens and the arrow nudges up-right on hover) *(added, by request)*. Images lazy-load. Blocks fade + `y: 30 → 0` as they enter the panel (motion only). *(added)*
- **Scroll:** page scroll is locked while open (Lenis stopped, `html.pj-open { overflow: hidden }`); the panel scrolls natively with `overscroll-behavior: contain`. Closing restores the exact homepage scroll position. *(added)*
- **Cards** link to the overlay address, `href="#/work/<slug>"`: a plain click opens the overlay, a new tab opens the homepage with it open (deep link). No card links to the old Framer pages; with JavaScript off, cards do nothing. If a case study fails to load, the overlay shows a "try again" button instead of a link out. *(updated, by request)*

---

## 9. Illustration style (future illustrations)

- Flat, geometric, minimal: circles, rounded rectangles, simple curves. No outlines heavier than 2.5px, no gradients except soft water tints.
- Palette: only section 2 colours. People are ink silhouettes or ink + one accent detail (a kite, a sail, a hat).
- Characters are faceless or have dot eyes only. Friendly, small and quiet; they support the type, never compete with it.
- Waves use the existing wave path language (soft quadratic curves, rounded line caps).
- All original work. No stock, no copied characters, no recognisable brands.
- One SVG per scene, layered groups (`#sky`, `#sea-back`, `#sea-front`, `#sand`, `#people`) so GSAP can animate each layer.
- The fun fact section and its scene were removed by request; these rules stay for any future illustration. *(updated)*

---

## 10. Voice & copy

- First person, confident, short. Fragments are fine. ("Still curious. Still shipping.")
- One idea per line. Contrast works well ("Digital is only half the story.").
- No buzzwords ("synergy", "passionate about", "pixel-perfect").
- Numbers only when real (from the CV): €100K funding, +20% enquiries, +30% sign-ups, 4+ years.
- Project page content is never rewritten (see section 8).

---

## 11. Accessibility checklist

- Semantic landmarks (`header`, `main`, `section[aria-labelledby]`, `footer`), one `h1`.
- Visible focus: `2px solid var(--accent)`, offset 3px.
- All images have meaningful `alt` (decorative = `alt=""`).
- Animated text keeps a readable copy for screen readers (`.visually-hidden`).
- Skip link to `#main`.
- Live region announces "Email copied".

---

## 12. Don'ts

- Don't add a second accent colour, a third font, or new shadow styles.
- Don't animate layout properties (width, height, top, left) on scroll.
- Don't pin sections on mobile.
- Don't change project page content or images.
- Don't use emoji as UI icons (only inside interest chips).
- Don't add illustrations without asking. (The footer has no avatar illustration; the avatar image is only the og:image.) *(added)*
