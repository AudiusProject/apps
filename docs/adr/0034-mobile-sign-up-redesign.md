# 0034. Sign-up redesign and Harmony inputs on mobile

- Status: Accepted; backdrop and sign-up color records superseded by [0035](0035-mobile-mono-brand-layer.md)
- Date: 2026-12-05

## Context

The mobile sign-up flow was redesigned with a frosted-glass look ([AudiusProject/apps#14835](https://github.com/AudiusProject/apps/pull/14835)), changing the harmony-native Button, TextInput, SelectablePill and LinearGradient components directly. Several choices work around iOS 26 Liquid Glass, React Native SVG and dark-theme token quirks that are easy to undo by accident. Each record links to where its comment sat at `55b161abe4`.

## Decisions

### `packages/mobile/src/harmony-native/components/Button/Button/Button.tsx`

- Disabled primary buttons use a faint fill (white 8% in dark themes, a 16% wash of the brand primary in light themes) with a dimmed label instead of the solid `neutral.n150` fill. In dark themes a solid gray slab with bold white text still read as tappable, and in light themes gray looked muddy on tinted sign-up surfaces. ([L77](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/Button/Button/Button.tsx#L77))
- Primary button text and icons use `staticWhite`, not `white`: the theme's `white` token is near-black in dark themes, which put dark text on the purple fill. ([L95](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/Button/Button/Button.tsx#L95))

### `packages/mobile/src/harmony-native/components/LinearGradient/LinearGradient.tsx`

- `toSvgStop` splits translucent colors into an opaque `stopColor` plus `stopOpacity`, because SVG stops ignore the alpha channel of `stopColor` and `rgba(...)` stops rendered fully opaque. ([L31](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/LinearGradient/LinearGradient.tsx#L31))

### `packages/mobile/src/harmony-native/components/input/SelectablePill/SelectablePill.tsx`

- Pills use a translucent fill and rim at rest and a flat brand fill when selected, with no live blur per pill, because lists render dozens of pills and the surface behind already provides any blur. ([L61](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/input/SelectablePill/SelectablePill.tsx#L61))
- The selected fill is `primary.primary`, not the lilac `secondary.s400`, so white labels stay legible in dark themes. ([L71](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/input/SelectablePill/SelectablePill.tsx#L71))
- The check icon on selected checkbox pills uses `staticWhite` because the theme's `white` is near-black in dark themes. ([L184](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/input/SelectablePill/SelectablePill.tsx#L184))
- An opt-in `glass` prop makes a pill see-through so content scrolling under a floating header shows through: a 10% white rest fill on iOS 26+ (the floating Liquid Glass capsule already blurs, and a per-pill blur nested in it rendered as a flat, opaque material), an ultra-thin blur plus 18% fill on older iOS, and a 90% brand fill when selected with the blur faded out. It is turned on only where a header holds a few pills (feed For You / Latest, Trending categories); long pill lists keep the cheaper translucent style. Android has no live blur, so its glass rest fill stays at 60% for legible labels.

### `packages/mobile/src/harmony-native/components/input/TextInput/TextInput.tsx`

- `FieldShell` must not clip its children: it carries the colored focus halo (an iOS shadow), which clipping would cut off. ([L67](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/input/TextInput/TextInput.tsx#L67))
- The keyboard "Done" accessory bar renders only for multiline fields and number-pad keyboards, the cases where the keyboard itself can't be dismissed. Everywhere else the return key does it, and callers set `returnKeyType` (`next`/`done`) for flow. ([L127](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/components/input/TextInput/TextInput.tsx#L127))

### `packages/mobile/src/harmony-native/foundations/color/color.ts`

- Mobile overrides `text.subdued` to `neutral.n600` in the default light theme: the shared `n400` (#9AA1B0) is about 2.6:1 on light surfaces, below WCAG AA, while `n600` is about 5.3:1. The override is mobile-only so web is unaffected. ([L111](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/foundations/color/color.ts#L111))
- Mobile overrides `text.subdued` to `neutral.n600` in the default dark theme: the shared `n400` (#636363) is about 3.2:1 on dark surfaces, `n600` about 6:1. ([L124](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/harmony-native/foundations/color/color.ts#L124))

### `packages/mobile/src/screens/app-screen/CompactHeader.tsx`

- The floating compact capsule (title pill and the scrolled Feed / Trending / Library controls) is tinted with the page background at 40% rather than 70%, so the glass actually reads as glass and content stays visible behind the pills.

### `packages/mobile/src/screens/sign-on-screen/SignOnStack.tsx`

- The sign-up back button is set through `unstable_headerLeftItems` with `hidesSharedBackground: true` as well as `headerLeft`, because iOS 26 otherwise wraps header bar items in a shared Liquid Glass pill. Screens that hide the back button must clear both. ([L48](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/SignOnStack.tsx#L48))

### `packages/mobile/src/screens/sign-on-screen/components/AccountHeader.tsx`

- Account header name and handle always use the emphasis text shadow and `staticWhite`: the default brand-gradient cover is bright enough to wash out white text, and the theme's `white` is near-black in dark themes. ([L240](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/AccountHeader.tsx#L240))

### `packages/mobile/src/screens/sign-on-screen/components/glass/GlassCard.tsx`

- `GlassCard` uses native Liquid Glass on iOS 26+, a UIVisualEffect blur plus translucent tint on older iOS, and a near-opaque tinted surface on Android, which has no live blur. ([L29](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/glass/GlassCard.tsx#L29))
- With native Liquid Glass, `GlassCard` adds no CSS shadow: the native material renders its own depth, and a shadow drew a visible rectangular halo around the card. ([L50](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/glass/GlassCard.tsx#L50))

### `packages/mobile/src/screens/sign-on-screen/components/glass/SignOnBackdrop.tsx`

- Every backdrop instance seeds its drift from the wall clock so consecutive screens in the sign-up stack show the aurora in the same position, keeping push transitions seamless. ([L93](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/glass/SignOnBackdrop.tsx#L93))

### `packages/mobile/src/screens/sign-on-screen/components/glass/SignOnThemeProvider.tsx`

- Sign-up overrides `text.subdued` and `icon.subdued` with a violet-tinted slate (#524B69 light, #C6BFDA dark) because neutral grays read as muddy on the purple aurora. Both stay above WCAG AA (4.5:1) everywhere on the backdrop and glass cards. The entry screen wraps its own Harmony ThemeProvider, so it applies the override again inside it. ([L7](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/glass/SignOnThemeProvider.tsx#L7))

### `packages/mobile/src/screens/sign-on-screen/components/glass/useIsDarkSignOn.ts`

- `useIsDarkSignOn` reads the Harmony theme in scope rather than the app theme, because the sign-on entry screen wraps itself in a theme that follows the system color scheme. ([L3](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/glass/useIsDarkSignOn.ts#L3))

### `packages/mobile/src/screens/sign-on-screen/components/layout.tsx`

- `PageScrollView` bleeds into the page gutter (negative horizontal margin, matching padding) so field focus glows and card shadows aren't clipped into a rectangle at the scroll view's edges. ([L76](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/components/layout.tsx#L76))

### `packages/mobile/src/screens/sign-on-screen/hooks/useSignOnHeaderHeight.ts`

- On Android, sign-up pages pad their content by at least the status bar inset plus the 56dp app bar, because `useHeaderHeight` under-reports the height of a transparent native-stack header there and the header overlapped the step counter. iOS uses `useHeaderHeight` as is.

### `packages/mobile/src/screens/sign-on-screen/screens/SelectArtistScreen/SelectedGenresTabBar.tsx`

- The genre tab bar's scrim stays transparent while the heading is visible and fades in as the collapsible header scrolls away, extending below the bar so cards fade out instead of meeting a hard edge. The tab view is clipped so the heading slides under the tab bar rather than behind the transparent navigation header. ([L107](https://github.com/AudiusProject/apps/blob/55b161abe468413b8f4e7b265e1739868a075c86/packages/mobile/src/screens/sign-on-screen/screens/SelectArtistScreen/SelectedGenresTabBar.tsx#L107))
