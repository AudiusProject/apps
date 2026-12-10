# 0035. Mono brand layer for the mobile app

- Status: Accepted
- Date: 2026-12-10

## Context

Audius rebranded in February 2026 from purple to a black-and-white system: a white or black logo, a near-black ground (#111111), slightly lighter panels (#1B1B1B), white text and thin outlines. The new look ships on the web landing page (`packages/web/src/public-site/pages/landing-2026`) and in the "Audius.co Landing Page 2026 Rebrand V1" Figma file. The mobile sign-up redesign ([0034](0034-mobile-sign-up-redesign.md)) still used the purple aurora and violet grays, so it read as the old brand.

## Decisions

- Brand colors live in `packages/mobile/src/components/brand/brandColors.ts`, with a light and a dark palette. Light mode uses white ground, #F6F6F8 panels and #111111 ink; dark mode uses the landing page's #111111 ground and #1B1B1B panels.
- `BrandThemeProvider` remaps the Harmony theme inside a subtree so `primary`, `secondary`, `text`, `icon`, `background`, `border` and `focus` tokens resolve to the mono palette. Screens opt in by wrapping themselves, so the rest of the app is unchanged until each surface is moved over on purpose.
- Subdued text is #A3A3A8 in dark (6.1:1 or better on every brand surface) and #5D5D66 in light (5.5:1 or better), both above WCAG AA.
- The sign-up backdrop is a flat ground with one slanted panel, after the landing page's diagonal bands. It replaces the animated aurora, which drew radial gradients on every frame. This supersedes the backdrop drift record in 0034.
- Sign-up no longer overrides `subdued` with violet slate; it uses the brand palette. This supersedes that record in 0034.
- Sign-up cards are solid brand panels with a hairline edge outside iOS 26. They no longer blur, because a flat backdrop gives a blur nothing to show.
- Primary buttons and selected pills pick their label color from the fill's luminance (`getOnFillColor`): fills brighter than 0.55 get #111111 text, darker fills keep `staticWhite`. White brand buttons in dark mode need dark labels, while the purple and Matrix themes keep white labels as before.
- The resting edge of `SelectablePill` in light mode is neutral (#111111 at 10 to 14%) instead of a purple tint, app-wide.
- Display type (Dust Bucer) and body type (Urbanist) from the rebrand are not bundled yet. Adding fonts needs a store build, and Dust Bucer needs a license check for mobile.
