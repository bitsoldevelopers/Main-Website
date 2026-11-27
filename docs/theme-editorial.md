# Site Theme — Handover

> **Current theme: the poster theme (2026-11-27), described first.** The editorial (paper and ink) system below it is what the public site looked like from 2026-10-25 to 2026-11-26. Its section structure and component files are still in use; its colours and type are not. Its values are now only the light defaults that the admin panel and the unsubscribe page read.

## Poster theme, site-wide (2026-11-27)

The day after the poster hero went live the owner asked for "the whole website" to be designed with the same theme. Every public page now sits on the hero's palette and type.

| Role | Value |
|---|---|
| Ground | Midnight `#010511` (`--background`, `bg-midnight`) |
| Raised surfaces (cards, panels, popovers) | `--card` `#070e26`, `--popover` `#0a1230`, hairline `rgba(255,255,255,0.1)` |
| Light | Deep Azure `#0046DE`: glows, lit frames, fills. Never text; `azure-soft` `#7aa2ff` is the text-safe tint. |
| Action and labels | Coral Rose `#FE6192`: one filled action per view, the small-capital labels, focus rings. Card-level buttons are outline pills. |
| Text | white; secondary `#a2abc4` (`text-muted-foreground`, `text-slate-600`) |
| Display (h1, h2, `.font-heading`) | League Gothic, width axis 88, uppercase, line-height 0.95 |
| Script word | Fraunces italic. Any `em`, `i`, `.italic`, `.text-gradient` or accent-coloured span inside an h1 or h2 takes it, in the heading's own colour. `type-script` sets it elsewhere (the testimonial quotes). |
| h3 and below, body | Inter |
| Labels, buttons, list rows | small capitals: Inter 600, 0.12–0.14em tracking (`type-caps`; every `Button` gets it) |

How it is wired:

- **Scope.** `app/(site)/layout.tsx` puts `site-poster` on the site's root element together with the two font variables (`--font-poster`, `--font-poster-script`), so only the public site downloads the faces. `globals.css` ("Poster theme") re-points the shadcn tokens, the whole slate scale and the old brand names on that element. The admin panel is outside it and unchanged.
- **The slate scale is turned over, not replaced.** `text-slate-900` is still "ink" (near-white here) and `bg-slate-50` still "the faintest surface" (near-midnight). A literal dark fill therefore needs `bg-midnight` or `bg-card`, never `bg-slate-900`; a literal light one `bg-white`.
- **Old brand names.** `brand-cyan` and `brand-accent` are coral, `brand-purple` is `azure-soft`, `brand-dark` and `brand-slate` are the ground and the raised surface, `brand-muted` the secondary text.
- **The `dark:` variants** that older sections carry never apply (the theme provider forces "light"); they are dead classes, left in place.
- **Heading sizes.** A condensed face needs more height, so on an h1 or h2 the size tokens behind `text-2xl` … `text-8xl` are larger and fluid. New headings can use `display-xl`, `display-lg` or `display-md` instead.
- **Helpers** (components layer, so utilities still override them): `poster-panel` (a lit frame; `--glow-x` / `--glow-y` move the light), `poster-card` (what `GlowingCard` renders), `poster-row`, `type-caps`, `type-script`.
- **Top-of-page light.** `.site-poster main::before` paints an azure glow behind the first screen of every page; the homepage hero's own frame covers it.
- **Overlays** (mobile menu, search) portal into `.site-poster`, not `<body>`, or they would fall back to the light defaults (`NavPortal.tsx`).
- **Navbar.** One tone now: white ink, coral dot, midnight glass once scrolled, outline "Book a call". The `onDark` switch and `.nav-tone` are gone.
- **Border colours.** The unlayered `* { border-color: var(--border) }` in `globals.css` was removed: it outranked every `border-*` colour utility on the site. The default still comes from the base layer.
- **Legal pages** use `blog-content` for their body (the `prose` classes they carried never had a plugin behind them). `blog-content` is written against the tokens, so it is dark on the site and light in the admin's article preview.

Verified on 2026-11-27 with Puppeteer on all 22 public pages at 1440×900 and 390×844: every page 200, one h1, no horizontal overflow, no text under 4.5:1 against the colour behind it (3:1 from 24px) apart from the decorative reel band; mega menu, language list, search, chat panel, contact popup and the phone menu sheet checked open. `/admin/login` and `/unsubscribe` unchanged. `eslint` and `tsc --noEmit` clean.

Not done: the share image (`app/opengraph-image.tsx`) still shows the older dark hero; there is no themed 404 page (Next's default renders on the light root).

### Page poster on the inner pages (2026-11-28)

After the roll-out the inner pages were still the old centred headers in new colours. They now open with `PageHero` (`src/components/PageHero.tsx`, styles in `page-hero.css`): the homepage hero's frame at page scale.

- **What it draws.** A lit midnight frame, a breadcrumb (the frame's only label), the h1 as a pair (`title` in the capitals, `script` as the italic line under them), an optional lede and actions, and one azure object from `components/home/Sculpture` where the hero has its portrait.
- **Sizes.** The capitals step down by title length (`data-size` xl / lg / md, up to 10 / 16 / more characters) and scale with the frame (`cqw`), not the viewport.
- **Layers.** Capitals 10, object 20, everything that has to be read 30; the object may overlap the capitals, never the copy. On phones the object hangs off the bottom-right corner; from 1024px it sits right of the copy.
- **Who uses it.** About, Services, AI solutions, Portfolio, Pricing, Blog index, Contact, Careers, Courses, Trading, the three city pages (with their two buttons) and each service page (first word in capitals, the rest as the script line, the same object the service has on the homepage dial, `service.desc` as the lede). Portfolio case pages, articles, legal pages and `/chat` keep their own headers.
- **Removed with the old headers:** the small labels above them ("AI Digital Marketing Agency — Pakistan", "Transparent Pricing — No Hidden Fees", "We Are Hiring", "Financial Technology", the city labels), the icon tile on service pages, and on Trading the animated bar chart marked "illustrative data" and a "View Trading Performance" button that had no action.
- **`.poster-grain`** moved from `poster-hero.css` to the components layer in `globals.css`, since both frames use it.
- **Homepage labels.** The small labels that only repeated their heading are gone (Our partners, Featured work, How we work, Pricing, Insights, Why BITSOL, FAQ). "Client voices" and the footer's "Goal → Growth" stay.
- **Navbar breakpoint.** The full menu row needs about 1270px, but it used to appear from 1024px, so between those widths it ran off the right edge and hid "Book a call". It now appears from 1280px (`xl`); below that the menu button and sheet are used. This fault was older than the poster theme.

Verified on 2026-11-28: 18 pages at 1440×900, 1024×768 and 390×844 (status 200, one h1, no horizontal overflow, no low-contrast text apart from the reel band); the navbar measured at 768, 1024, 1180, 1279, 1280, 1366 and 1440; `eslint` and `tsc --noEmit` clean.

# Editorial Theme (2026-10-25 to 2026-11-26)

On 2026-10-25 the owner asked for the whole site to take the look of https://orionix.framer.website/, and later the same day pasted that page's source and asked for the landing page to be reverse-engineered and rebuilt the same way for BITSOL. This document records what that look is, how it is wired into the codebase, what changed, and how it was verified. It supersedes the seven-scene homepage described in `homepage-handover.md`.

## The system

| Role | Value |
|---|---|
| Page background ("paper") | `#f9f8f6` |
| Ink (text, primary buttons, dark panels) | `#141414` |
| Secondary text | `#656565`; tertiary `#a4a4a4` |
| Accent (label-pill dots, stat suffixes, nav dot, hover) | `--brand-accent`, `#0066ff`. The reference uses pure red here; the owner's blue was kept. Changing it is one line in `globals.css`. |
| Cards | white, 1px `rgba(0,0,0,0.06)` border, 28px radius, soft shadow on hover; images sit in a white 6px frame |
| Buttons | pill, 40px; ink with white text, or hairline outline; white on dark panels |
| Display type (h1–h3 and `.font-heading` on the public site) | Fraunces, weight ~370, `"opsz" 72, "SOFT" 100, "WONK" 1` (the reference's settings), letter-spacing −0.025em (h1 −0.035em) |
| Text | Inter |
| Labels, dates, small data | Geist Mono, 11px, uppercase, 0.08em tracking (`Eyebrow` pill with the accent dot) |
| Page column | `wrap`: 1440px max, 24px gutters on phones, 72px from the tablet breakpoint |
| Mode | light only; the theme is forced light and the toggles are gone |

## Where it lives

- `src/app/globals.css`
  - `@theme`: the old brand names (`brand-cyan`, `brand-purple`, …) and the whole `slate` scale are remapped to the editorial palette; `--animate-marquee`, `--animate-marquee-reverse` and `--animate-coin` loops (all switched off under `prefers-reduced-motion`).
  - `@utility wrap`, `rule-dotted`, `rule-dotted-dark` (the pricing cards' dotted rules).
  - `@theme inline`: the three font stacks. They must stay `inline`: next/font sets `--font-inter` etc. on `<body>`, and a plain `@theme` evaluates the stack on `:root`, where those variables do not exist, so the whole stack falls back to the browser serif.
  - `:root`: `--nav-height: 96px`, `--brand-accent`, and the shadcn tokens. Note `--accent` is shadcn's (a background colour); the dot colour deliberately has its own name.
  - `.site-editorial :is(h1, h2, h3, .font-heading)`: serif display type. Unlayered on purpose so it wins over `font-bold`; it therefore also wins over `font-sans`, so sans text inside those slots (the FAQ questions) is a `span`, not a heading.
- `src/app/layout.tsx`: Fraunces with `axes: ["opsz", "SOFT", "WONK"]`, Inter, Geist Mono (and Montserrat for the logo); `ThemeProvider` has `forcedTheme="light"`.
- `src/app/(site)/layout.tsx`: adds `site-editorial`; navbar, footer, smooth scroll, floating widgets.
- `src/components/navbar/Navbar.tsx`, `navbar.css`: transparent over the hero frame, paper + hairline once scrolled; 96px tall on laptops (72px scrolled); an accent dot under the current section's link and on hover; ink "Book a call" pill.
- `src/components/Footer.tsx`: the reference's closing frame on every page: dark rounded panel with the "Goal → Growth" CTA and the glass spheres, a mono row of social links, the "bitsol" wordmark set huge in a grey gradient, then a slim bar with the copyright and the site links (company + legal). The four link columns of the previous footer are gone; `ClosingCta.tsx` is no longer rendered anywhere.
- `src/components/home/editorial.tsx`: `Eyebrow`, `Tag` (`light` | `muted` | `dark`), `SectionHeading`.

## Poster hero (2026-11-26)

The owner sent a reference (a dark poster hero: giant condensed words either side of a neon-lit portrait, script words under them, one coral button, a row of tool logos) with three colours, and asked for "these colours and this type of home hero section". Only the hero and the bar over it changed; every section below it is still the editorial system above.

| Role | Value |
|---|---|
| Ground | Midnight `#010511` (`--color-midnight`) |
| Light: the glow behind the portrait | Deep Azure `#0046DE` (`--color-azure`) |
| Action, rim light, small labels | Coral Rose `#FE6192` (`--color-coral`). The reference's swatch label reads like `#FEB192`, which is a peach; the swatch itself and the button are this pink. |
| Big words | League Gothic, width axis at 88, uppercase |
| Script words | Fraunces italic (`"opsz" 144, "SOFT" 100, "WONK" 1`) at half the big words' size |

- `src/components/home/PosterHero.tsx`: the h1 is "Growth systems"; "Built to scale" is a paragraph set the same way. (It declared both fonts itself until 2026-11-27; the site layout loads them now.)
- `src/components/home/poster-hero.css` holds the layout. Three planes inside `.poster-stage`: big words (10), portrait (20), everything that must stay readable (30). The column wrappers must not get a transform, opacity or filter, or the planes collapse. Type scales with the stage (`cqw`), and the stage is capped at 1520px.
- From 1024px it is the poster (absolute columns, portrait bottom-centre, capped at `min(89%, 56cqw)` so it never covers the words). Below that the columns dissolve into a grid: title, tagline, copy, button, portrait. The services list and the studio line show from 1024px, the platforms strip from 640px.
- The platforms strip sits 116px above the frame's bottom edge and the studio time and email sit bottom-left, because the floating dock covers the bottom centre and the chat button the bottom-right.
- `src/assets/home/hero-portrait.webp` (1020×967, 36 KB, alpha) is an AI-generated illustration (Magnific, free plan, so 1024px is the largest available; a sharper one needs a paid plan or another source). It is imported statically and served unoptimized. To change the figure, replace the file with another cut-out whose shoulders run off the bottom edge.
- Until 2026-11-27 `Navbar.tsx` set `nav-glass--on-dark` on the homepage until the page scrolled, and `navbar.css` re-pointed the bar's tokens on three `.nav-tone` parts. With the whole site dark that switch was removed; the bar has one tone (see the first section).

Verified with Puppeteer at 390×844, 820×1180, 1024×768, 1280×720, 1366×768, 1440×900 and 1920×1080: no horizontal overflow, one h1, both fonts loaded, mega menu, link and button hover states, the scrolled bar. `eslint` and `tsc --noEmit` clean.

## Homepage, section for section

`src/app/(site)/page.tsx` keeps its metadata, canonical, JSON-LD (WebPage + FAQPage) and data fetching (blog posts now include `image`), and renders, in the reference's order:

| # | Reference | BITSOL component | Notes |
|---|---|---|---|
| 1 | Hero (replaced 2026-11-26, see "Poster hero" below; the reference's coin hero is no longer rendered) | `PosterHero` + `poster-hero.css` + `HeroLayer` + `HeroClock` + `CopyEmail` | Dark poster frame in the owner's second palette. `EditorialHero` and `HeroCoins` stay in the tree, unused; putting `<EditorialHero />` back in `page.tsx` restores the old opening frame. |
| 2 | "Our clients": heading left, three drifting rows of grey logos | `Partners` | Row one is the owner's four partner claims (Meta, Microsoft, AUDI Pakistan, Shahnawaz Motors, each with its claim line); rows two and three name platforms the services run on. Text wordmarks with small glyphs, no third-party logo files. The grid tracks are `minmax(0, …)` so the `w-max` marquee cannot size the column. |
| 3 | "Watch our reel": giant sliding serif band, centred video with a mirrored reflection | `ReelSection` (server) + `ReelMedia` + `GlassSpheres` | Drop the showreel at `public/videos/reel.mp4` (optional `reel-poster.jpg`) and it plays muted on loop, click to pause, with the band reading "Watch our reel". Until then the panel shows the glass spheres and the band reads "Strategy · Creative · Growth". |
| 4 | "Featured work": heading + ink button, six portrait cards in two stepped columns | `PortfolioPreview` + `ParallaxImage` | First six of `lib/portfolio.ts`; 4:5 frames (the reference is 3:4, the sources are landscape); per-card width/offset presets; tags = category + two tech. Images drift ±7% on scroll. |
| 5 | Services: pinned stage, dial of numbers on the left turning as you scroll, service blocks sliding through the centre (next one blurred below), clay object on the right | `ServicesGrid` + `Sculpture` | All eight services, 70vh of scroll each; `framer-motion` `useScroll` drives the dial rotation, block offsets/blur and sculpture crossfade. The dial shows from `xl`; the pinned stage from `lg`; below that a plain numbered list. Sculptures are eight CSS "clay" compositions. |
| 6 | "How we work": heading left, three columns with round icon chips | `ProcessSteps` | Same three steps as before, with small gradient glyphs in white chips. |
| 7 | Pricing: icon + plan name, copy, dotted rule, five benefits with line icons, dotted rule, price, full-width "Inquire for …" button; featured plan inverted | `PricingPreview` | The three plans from `lib/pricing.ts`; the popular one is the dark card. Buttons go to `/contact?plan=<name>`. |
| 8 | "Client voices": centred heading, three dark portrait cards fanned out, faint lines at the edges; then three rolling stats with a red suffix | `Testimonials` + `StatsRow` | CMS testimonials (title + quote); a round monogram stands in for the portrait, no roles or names are invented. Stats count up on first view; the suffix takes the accent. |
| 9 | "Insights": heading + white "View all" pill; cards with date, serif title, copy, grey tag, thumbnail | `BlogPreview` | Uses the post's `image`; a slug-keyed duotone wash with the tag initial stands in when there is none. Hidden when the database is unreachable (the `/api/blog` fallback returns 500 locally). |
| 10 | — | "Why BITSOL" | Kept for its keyword content; restyled to the card system with the city links. |
| 11 | FAQ: heading left, numbered rows with a round chevron | inline in `page.tsx` | Serif numbers in tertiary, sans questions, `details`/`summary`. |
| 12 | Dark CTA + socials + wordmark + copyright | `Footer` | On every page. |

## Verification on 2026-10-25 (rebuild)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx eslint` on every file added or rewritten | exit 0 |
| `npm test` | 13 files, 133 tests passed |
| `npm run build` | exit 0 (compiled in 26s, 66 static pages; the only warning is the pre-existing Cache-Control notice) |
| Puppeteer, 1440×900, `/`: hero, partners, reel, works, pinned services stage at five scroll positions, process, pricing, testimonials, stats, Why BITSOL, FAQ, footer | all render as designed; `document.documentElement.scrollWidth` = 1440 (no horizontal overflow); console clean apart from the report-only CSP notes for Google ad frames and the `/api/blog` 500 (local MySQL down) |
| Puppeteer, 390×844, `/`: hero, partners, services list, process, pricing, FAQ, footer | no horizontal overflow; dock and chat widget overlap the hero's bottom bar at the very bottom of the first screen (site chrome, pre-existing) |
| Blog cards | seen with the three latest real posts once local MySQL was started (date, serif title, excerpt, tag chip, thumbnail); `/blog` returns 200 |
| Lighthouse / Core Web Vitals | not measured; no score is claimed |

Full-page puppeteer captures of this page are unreliable: the pinned stage uses `vh`, and the capture's tall emulated viewport stretches it and reflows the page. Use viewport captures at scroll positions.

## Known issues and follow-ups

- No showreel video exists yet; the reel slot shows the spheres until one is added at `public/videos/reel.mp4`.
- The testimonial cards show monograms; if the CMS gains a photo field, `Testimonials.tsx` has the slot for it.
- The footer no longer lists the service pages (the reference has no link columns). They remain linked from the navbar's hub link, the homepage services section and the mega menu. Add a row back if internal linking for the service pages drops.
- `ContactPopup` opens on scroll depth (pre-existing) and sits over whatever is on screen; the floating dock covers bottom-centre content on every section.
- The OG image (`src/app/opengraph-image.tsx`) and the email templates still use the old cyan/purple; they are separate assets and were left alone.
- `SplineSceneBasic.tsx`, `hero/Hero.tsx`, `Hero3D.tsx`, `HeroObject.tsx`, `ImmersiveHomepage.tsx`, `ClosingCta.tsx`, `ui/splite.tsx`, `ui/spline-scene.tsx`, `ui/entropy.tsx`, `ui/theme-toggle.tsx`, `ui/footer-theme-toggle.tsx`, `ui/morphing-card-stack.tsx` are unused by the site. Removing them and the `@splinetool/*` packages needs the owner's approval.
- `dark:` classes across the site are dead under the forced light theme; harmless.
- The stats ("150+", "25+", "98%") and the partner claims are the owner's existing content and were not verified here.
- Dev-only: the `public, max-age=31536000, immutable` Cache-Control rules in `next.config.mjs` apply only when `NODE_ENV === "production"`. Browsers that stored dev chunks under the old header kept executing them even after hard reloads (dynamic chunks such as `FloatingDock` are fetched after the page load, outside the reload's cache bypass), which showed as "module factory is not available" for the removed `Moon` import and as hydration mismatches on edited class names. `next.config.mjs` now sets a `deploymentId` of `dev-<timestamp>` on every dev-server start, which appends `?dpl=<id>` to every asset URL, so those stale entries are never requested again. Production sets no id and is unchanged.

## Rollback

Nothing is committed. The working tree also holds unrelated, uncommitted social-module changes, so do not `git checkout .`. To undo only the theme, restore these paths: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/(site)/layout.tsx`, `src/app/(site)/page.tsx`, `src/components/{Footer,FloatingDock}.tsx`, `src/components/navbar/{Navbar.tsx,navbar.css}`, `src/components/ui/{button,glowing-card,Logo}.tsx`, `src/components/home/*`, `src/lib/{services,pricing}.ts`, plus the remapped files listed by `git diff --stat`, and delete the new files under `src/components/home/` (`HeroCoins`, `CopyEmail`, `GlassSpheres`, `ReelMedia`, `ReelSection`, `ParallaxImage`, `Sculpture`) and `docs/theme-editorial.md`.
