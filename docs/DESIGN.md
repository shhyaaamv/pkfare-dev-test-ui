# Design System

Minimal, blue, glassmorphic. All styling is driven by CSS variables: change a token, the whole app changes.
Files: `src/styles/{tokens,themes,base,animations,index}.css`. Theme switch: `<html data-theme="light|dark|ocean|sky">`.

## Tokens (tokens.css)
| Group | Tokens |
|---|---|
| Fonts | --font-sans, --font-mono, --fs-xs..2xl, --fw-*, --lh |
| Spacing | --space-1..8 |
| Radii | --radius-sm/md/lg/xl/pill |
| Blur | --blur-sm/md/lg, --glass-saturate |
| Z-index | --z-base, sticky, drawer, modal, popover, toast |
| Motion | --dur-fast/base/slow/bg, --ease-out/in-out/spring |
| Misc | --focus-width, --focus-offset, --control-h, --content-max |

## Semantic color tokens (themes.css, per theme)
--bg, --bg-gradient (animated mesh), --surface-glass, --surface-glass-strong, --surface-solid (no-blur fallback), --border-glass, --border-subtle, --text, --text-muted, --primary(-hover/-contrast), --accent, --success/warning/danger/info (+ -bg), --focus-ring, --input-bg, --overlay, --code-*, --shadow-sm/md/lg/inset.

## Themes
light (airy white-blue), dark (navy), ocean (deep blue/teal), sky (bright blue).

## Classes
.glass .glass-strong .card .popover .modal(__header/__body/__footer) .modal-backdrop .drawer(__header/__body) .toast(--success|warning|danger|info) .toast-region .btn .btn-primary .btn-ghost .btn-icon .btn-sm .badge(--primary|success|warning|danger|info) .chip(--active) .kbd .code-block(.tok-key/string/number/bool/null) .table(.table-wrap) .skeleton .spinner .breadcrumbs(__sep) .stepper .step(--active|done, __dot, __label) .field(__hint,__error) .container .stack .row .muted .mono .visually-hidden
Animation: .anim-fade-up .anim-fade .anim-scale-in .anim-pulse .anim-spin .t-fast/base/slow .hover-lift .plane-loader(__track,__plane)

## Motion
Short (120-420ms), ease-out; entrances only fade/scale/slide. Background drift is slow. prefers-reduced-motion disables all but a slow spinner.

## Decisions
- Accessibility: text tokens chosen for >=4.5:1 on glass; glass-strong used for overlays holding text; focus ring always visible.
- Fallbacks: `@supports` for backdrop-filter (opaque --surface-solid otherwise); `prefers-reduced-transparency` forces solid.
- Not NON-blue accents except small teal accent.
- Icons: 24px, 1.75 stroke, currentColor, `<Name>Icon` components.
