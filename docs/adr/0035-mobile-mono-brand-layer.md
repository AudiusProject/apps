# 0035. Mono brand layer for the mobile app

- Status: Accepted
- Date: 2026-12-10

## Context

Audius rebranded in February 2026 from purple to a black-and-white system: a white or black logo, a near-black ground (#111111), slightly lighter panels (#1B1B1B), white text and thin outlines. The new look ships on the web landing page (`packages/web/src/public-site/pages/landing-2026`) and in the "Audius.co Landing Page 2026 Rebrand V1" Figma file. The mobile sign-up redesign ([0034](0034-mobile-sign-up-redesign.md)) still used the purple aurora and violet grays, so it read as the old brand.

## Decisions

- Brand colors live in `packages/mobile/src/harmony-native/foundations/color/brand.ts`, with a light and a dark palette. Light mode uses white ground, #F6F6F8 panels and #111111 ink; dark mode uses the landing page's #111111 ground and #1B1B1B panels.
- `applyBrandColors` maps `primary`, `secondary`, link, accent and active colors, `link.visible`, `special.blue`, the premium purple (`special.lightGreen`, `text`/`icon.premium` and `special`, used by Extras, Premium, the artwork dog-ear and buy buttons), `background.primary`/`accent`, `border.accent` and `focus` to the brand ink (#111111 in light, white in dark). With `surfaces` on (the default), it also sets the ground, panels, body text and hairlines from the brand palette.
- The mobile Default theme (light and dark) applies the brand colors with `surfaces: false`: purple accents become ink, while the existing neutral surfaces and text stay, so the card and list hierarchy across the app keeps working. Classic and Matrix keep their colors, so anyone who wants purple can switch to Classic.
- `BrandThemeProvider` applies the full brand palette, surfaces included, inside a subtree. Sign-up uses it so it looks the same in every theme.
- Places that put `staticWhite` text or icons on a primary or secondary fill now pick the label with `getOnFillColor`, because the dark Default fill is white. The selected suggested-artist tile uses the darker end of the secondary ramp so one label color stays readable across its gradient.
- Page titles (root header, screen header, Trending header) draw in the plain text color in the Default theme through `usePageHeaderColors`; Classic and Matrix keep the gradient. Rewards, $AUDIO and referral tiles built from `special.gradientStop1/2`, and the coin gradients, keep their colors for now.
- Subdued text is #A3A3A8 in dark (6.1:1 or better on every brand surface) and #5D5D66 in light (5.5:1 or better), both above WCAG AA.
- The sign-up backdrop is a flat ground with one slanted panel, after the landing page's diagonal bands. It replaces the animated aurora, which drew radial gradients on every frame. This supersedes the backdrop drift record in 0034.
- Sign-up no longer overrides `subdued` with violet slate; it uses the brand palette. This supersedes that record in 0034.
- Sign-up cards are solid brand panels with a hairline edge outside iOS 26. They no longer blur, because a flat backdrop gives a blur nothing to show.
- Primary buttons and selected pills pick their label color from the fill's luminance (`getOnFillColor`): fills brighter than 0.55 get #111111 text, darker fills keep `staticWhite`. White brand buttons in dark mode need dark labels, while the purple and Matrix themes keep white labels as before.
- The resting edge of `SelectablePill` in light mode is neutral (#111111 at 10 to 14%) instead of a purple tint, app-wide.
- The rebrand font is Urbanist, bundled as static weights `Urbanist-Thin` through `Urbanist-ExtraBold`, cut from the open-source variable font (SIL OFL, license in `src/assets/fonts/Urbanist-OFL.txt`). It ships only in a store build, not over the air.
- Dust Bucer, the display face on the 2026 web landing page, is not used in the app. It is a narrow headline face that reads small and odd at app title sizes, and it is a commercial font whose app license is unconfirmed.
- `BrandThemeProvider` swaps `typography.fontByWeight` to Urbanist, so sign-up is set in Urbanist. Sign-up step headings use Urbanist ExtraBold through `brandDisplayStyle(28, 36)`, the same size as the Avenir heading they replace. Urbanist's capitals are within 2% of Avenir's height, so no size scaling is needed. `brandDisplayStyle` keeps the line at least one em tall and turns off Android's font padding.
- Page titles in the Default theme use Urbanist ExtraBold through `usePageTitleFont`, sized from each header's own Avenir style. The rest of the app keeps Avenir for now: the legacy `makeStyles` typography is static and not theme-aware, so moving the whole app to Urbanist is a separate change.
