# ThreeUI Kage source integration

This private local package exposes the Kage component through the configured
`@designcodeio/threeui` import. It contains the registered source rather than a
reconstruction or a dependency on the ThreeUI documentation website.

- Bundle: https://threeui.com/source-code/kage-landing-page.json
- Canonical HTML SHA-256: `c8e06b90397ac246baf0ab6f32f5f6b570acc6fe03c7009f711b579fb72d9f49`
- Binary/runtime source: the official `@designcodeio/threeui@1.2.0` npm archive.
- The HTML, fonts, Three.js runtime, and all 14 images are copied byte-for-byte
  into `public/landing-pages/`, preserving the authored relative asset paths.
- `LandingPageFrame.tsx`, `pageTypography.ts`, `pageRecipes.ts`, and `threeui.css`
  are byte-exact registered sources. `registered/LandingPages.tsx.txt` preserves
  the entire original component module. `KageLandingPage.tsx` extracts its Kage
  export unchanged, importing only that export's dependencies so unrelated pages
  and their assets are not required.
- `registered-source.json` preserves the complete source bundle and all hashes.
- The shared stylesheet's additional `fonts/fragment-mono.woff2` is decoded
  byte-for-byte from the same official package's embedded font data.

The hosted canonical HTML is transformed for ThreeUI's own hosting and does not
match the requested hash; the original HTML in the npm archive does match.
Typography overrides are applied by the original frame to the live document,
leaving the HTML file on disk unchanged.

Run `node scripts/verify-kage-source.mjs` from the application root to verify
every registered source file and binary asset against the bundle.

The upstream license and asset/font notices are retained alongside this file.
