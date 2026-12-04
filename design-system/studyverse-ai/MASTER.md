# StudyVerse AI — UI/UX Pro Max Design System (`MASTER.md`)

Generated following **ui-ux-pro-max** EdTech + AI SaaS + Analytics Dashboard guidelines.

## 1. Visual Direction & Theme Tokens
- **Style**: Minimal Swiss SaaS + Subtle Glass Surfaces + Soft Elevation
- **Typography**:
  - Headings: `Plus Jakarta Sans` (`font-heading`, weights 600–800, `text-wrap: balance`)
  - Body & UI: `Inter` (`font-sans`, weights 400–600, `1.5–1.7` line-height)
  - Formulas, Room Codes & Timers: `JetBrains Mono` + `tabular-nums`
- **Light Mode Palette (WCAG AA >= 4.5:1)**:
  - Canvas: `#F8FAFC`
  - Elevated Card: `#FFFFFF`
  - Primary Ink: `#0F172A`
  - Secondary Ink: `#475569`
  - Border: `#E2E8F0`
  - Primary Brand: `#4F46E5` (On-primary: `#FFFFFF`)
  - AI Accent: `#7C3AED` / `#2563EB`
- **Dark Mode Palette (Midnight Navy)**:
  - Canvas: `#070A14`
  - Elevated Card: `#0D1224`
  - Primary Ink: `#F1F5F9`
  - Secondary Ink: `#94A3B8`
  - Border: `#1E293B`
  - Primary Brand: `#6366F1`

## 2. Accessibility & Interaction Standards
- Keyboard `Skip to main content` link at top of application shell.
- Visible `focus-visible` 2px ring (`#4F46E5`) on all interactive controls, never hidden behind sticky bars.
- Respect `prefers-reduced-motion` via CSS media query and Framer Motion `MotionConfig reducedMotion="user"`.
- Vector SVG icons only (Lucide) with `aria-hidden="true"` when paired with visible labels, and `aria-label` on all icon-only buttons.
- Minimum comfortable touch targets (`>= 40px` desktop, `>= 44px` mobile controls) with `touch-action: manipulation`.
- No color-only status indicators: pair status colors with icons and explicit text labels.
