# Prompt — Add Stacked Showcase Section Below Hero

## Context

Next.js 14 + React + Tailwind + Framer Motion landing page. Below the hero section, add a new showcase section that displays three app screenshots in a **stacked card fan layout** (like spread playing cards or Dribbble-style cascading mockups).

## Asset Locations

Three page screenshots are stored in the project's `public/docs/` directory (copy them from `docs/` to `public/docs/` so Next.js can serve them as static images):

```
public/docs/scrappingleads/screen.png    ← Scraping dashboard (CENTER card)
public/docs/whatsappoutreach/screen.png  ← WhatsApp outreach (LEFT card)
public/docs/emailoutreach/screen.png     ← Email outreach (RIGHT card)
```

## Layout — Stacked Fan Cards

Three browser-frame cards arranged in a fan/cascade formation:

```
        ┌──────────────┐
    ┌───┤  Scraping     ├───┐
    │   │  (CENTER)     │   │
    │   │  Front layer  │   │
┌───┴┐  └──────────────┘  ┌┴───┐
│ WA  │                    │Email│
│(LEFT)│                   │(RIGHT)│
│Behind│                   │Behind│
└─────┘                    └─────┘
```

**Center card (Scraping Leads):**
- Position: front/center, z-index highest
- Rotation: 0° (straight, no tilt)
- Scale: 1 (full size)
- Y offset: 0
- This is the hero card — largest and most prominent

**Left card (WhatsApp Outreach):**
- Position: behind and to the left
- Rotation: rotate(-6deg) — tilted slightly counter-clockwise
- Scale: 0.92 (slightly smaller)
- X offset: translateX(-60px) — shifted left
- Y offset: translateY(20px) — slightly lower
- Z-index: behind center card
- Subtle shadow to create depth

**Right card (Email Outreach):**
- Position: behind and to the right
- Rotation: rotate(6deg) — tilted slightly clockwise
- Scale: 0.92
- X offset: translateX(60px) — shifted right
- Y offset: translateY(20px) — slightly lower
- Z-index: behind center card

## Card Design

Each card is wrapped in a **browser window frame** mockup:

```
┌─────────────────────────────────┐
│ ● ● ●    LeadFlow AI - Scraper  │  ← Top bar (fake browser chrome)
├─────────────────────────────────┤
│                                 │
│         screen.png              │  ← Screenshot image
│         (the mockup)            │
│                                 │
└─────────────────────────────────┘
```

**Browser frame styling:**
- Outer container: white background, rounded-xl (12px), border 1px solid #e2e8f0, shadow-xl for center card, shadow-lg for side cards
- Top bar: 40px height, light gray background (#f8fafc), bottom border 1px solid #e2e8f0
- Three colored dots in top bar (left side): red (#ef4444), yellow (#f59e0b), green (#10b981) — each 10px circles with 6px gap
- Title text in top bar (center): small gray text showing the page name
  - Center card: "LeadFlow AI — Lead Scraper"
  - Left card: "LeadFlow AI — WhatsApp Outreach"
  - Right card: "LeadFlow AI — Email Outreach"
- Below top bar: the screenshot image filling the card width, with overflow hidden and rounded bottom corners

**Card dimensions:**
- Max width of center card: ~700px (responsive, shrinks on smaller screens)
- Image aspect ratio preserved, do not crop or stretch
- The entire card group is centered horizontally on the page

## Section Wrapper

```tsx
<section className="relative py-20 overflow-hidden bg-gradient-to-b from-white to-[#f0f7ff]">
  {/* Section title */}
  <div className="text-center mb-16">
    <h2>See It in Action</h2>
    <p>From scraping to sending — one connected workflow.</p>
  </div>

  {/* Card stack container */}
  <div className="relative flex items-center justify-center h-[500px] max-w-5xl mx-auto">
    {/* Left card (WhatsApp) — behind */}
    {/* Center card (Scraping) — front */}
    {/* Right card (Email) — behind */}
  </div>

  {/* Labels below cards */}
  <div className="flex justify-center gap-12 mt-8">
    <span>WhatsApp Outreach</span>
    <span>Lead Scraper</span>
    <span>Email Outreach</span>
  </div>
</section>
```

## Animations (Framer Motion)

### Entrance Animation

When the section scrolls into viewport, the cards animate in with a staggered cascade:

1. **Center card** enters first: fades in + slides up from 40px below (0ms)
2. **Left card** enters second: fades in + slides in from the left + rotates to its tilted position (200ms delay)
3. **Right card** enters third: fades in + slides in from the right + rotates to its tilted position (400ms delay)

```tsx
// Center card
<motion.div
  initial={{ opacity: 0, y: 40 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true }}
  transition={{ duration: 0.6, ease: "easeOut" }}
  className="absolute z-30"
  style={{ transform: "rotate(0deg) scale(1)" }}
>

// Left card
<motion.div
  initial={{ opacity: 0, x: -100, rotate: 0 }}
  whileInView={{ opacity: 1, x: -60, rotate: -6 }}
  viewport={{ once: true }}
  transition={{ duration: 0.6, ease: "easeOut", delay: 0.2 }}
  className="absolute z-20"
  style={{ transform: "scale(0.92) translateY(20px)" }}
>

// Right card
<motion.div
  initial={{ opacity: 0, x: 100, rotate: 0 }}
  whileInView={{ opacity: 1, x: 60, rotate: 6 }}
  viewport={{ once: true }}
  transition={{ duration: 0.6, ease: "easeOut", delay: 0.4 }}
  className="absolute z-20"
  style={{ transform: "scale(0.92) translateY(20px)" }}
>
```

### Hover Interaction

When user hovers over the **left card**, it:
- Increases z-index to top
- Rotates to 0° (straightens)
- Scales to 1.0
- Moves slightly toward center
- Smooth 0.3s transition

Same behavior for the **right card** on hover.

When user hovers the **center card**, it:
- Slightly scales up to 1.03
- Shadow increases

This lets users "peek" at each card by hovering.

```tsx
// Hover variant for side cards
<motion.div
  whileHover={{
    rotate: 0,
    scale: 1.02,
    x: 0,
    y: 0,
    zIndex: 40,
    transition: { duration: 0.3 }
  }}
>
```

### Subtle Floating

After entrance, the entire card group has a very subtle continuous floating animation (up/down 6px over 4 seconds) to keep it feeling alive:

```tsx
<motion.div
  animate={{ y: [0, -6, 0] }}
  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
>
```

## Labels Under Cards

Three small labels centered below the card stack identifying each screen:

```
        📊 Lead Scraper          💬 WhatsApp Outreach          📧 Email Outreach
        ──────────────           ─────────────────────         ──────────────────
        "Scrape Google Maps"     "Bulk send via WhatsApp"      "Cold email campaigns"
```

Each label: icon + title in semibold slate-700 (14px) + subtitle in slate-400 (12px). Center label is slightly larger/bolder to match the center card prominence.

## Mobile Responsive (below 768px)

- Stack all three cards vertically instead of fanned
- Remove rotation and x-offset
- Show them as a vertical stack with slight overlap (each card offset by -30px on Y axis)
- Or alternatively: show only the center card at full width with two small thumbnail previews below it as a horizontal row
- Reduce card max-width to 90vw

## File to Create

Create `src/components/ShowcaseCards.tsx` as a React client component. Import it in the landing page and place it immediately after the Hero section.

## Image Handling

Use Next.js `<Image>` component with the screenshots:

```tsx
import Image from 'next/image'

<Image
  src="/docs/scrappingleads/screen.png"
  alt="LeadFlow AI Scraping Dashboard"
  width={700}
  height={450}
  className="w-full h-auto"
  priority={false}
/>
```

Make sure the images are in `public/docs/` directory so Next.js serves them as static files.

## Colors

- Section bg: gradient from white → #f0f7ff (ice blue)
- Card frame bg: white
- Card top bar bg: #f8fafc
- Card border: #e2e8f0
- Card shadow (center): `shadow-xl`
- Card shadow (sides): `shadow-lg`
- Section title: slate-900
- Section subtitle: slate-500
- Labels: slate-700 title, slate-400 subtitle