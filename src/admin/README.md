# Admin

`AdminApp.tsx` owns every address under `/admin`. `AdminShell.tsx` is the frame (sidebar, mobile drawer, page title).

## Adding or changing a section

1. A section is a folder `src/admin/sections/<id>/` with a default-exported component in `index.tsx`,
   its own `*.styles.scss`, and its own `strings.ts` built with `createAdminStrings` (`src/admin/i18n.ts`).
2. Register it once in `src/admin/sections.tsx` (title, description, group, path).
3. Build the screen from `src/admin/ui` (`Panel`, `StatusPill`, `EmptyState`, `SaveBar`).
4. Do not edit another section's folder, `AdminShell`, or `ui`. If the shared pieces need to change, say so in your report.

Rules that hold for every section: Vietnamese and English text, 44px touch targets, visible focus,
works at 390px and 1280px, light and dark theme, no personal data from the old CV.
