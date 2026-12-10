# Architecture

Astro builds static HTML. React islands provide interactive Three.js scenes;
small TypeScript modules enhance navigation, motion and catalog controls.

```mermaid
flowchart LR
  A[Product JSON] --> B[Zod validation and visibility rules]
  B --> C[Astro static pages]
  D[Local artwork and font] --> C
  C --> E[HTML and static assets]
  E --> F[Browser]
  F --> G[Lazy React and Three.js scenes]
  F --> H[Catalog and navigation enhancement]
```

`HeroExperience` controls scene loading, motion preference, visibility and error
fallback. `HeroScene` renders a textured sphere, atmosphere shader and deterministic
particles. `StoryExperience` loads the lower scene when appropriate. Motion pauses
when scenes are offscreen, the tab is hidden or the visitor requests it.

`src/lib/product-schema.ts` validates product records, local image paths and HTTPS
checkout destinations. `visibleProducts` filters publication status before routes
are generated. A default build excludes the sole illustrative draft. Draft preview
uses `.preview-dist` and `.preview-astro`, remains `noindex`, and cannot use a public
site origin. The optional `/lab/motion/` route is generated only in draft preview.

The catalog's search, categories and ordering run in the browser. There is no
database, authentication system, payment processor or contact-submission service.

`scripts/build-headers.mjs` generates CSP hashes for inline scripts. The optional
Nginx configuration consumes these headers. Astro's local preview is not proof
that deployment security headers or TLS have been configured.

The snapshot retains existing application tests. Historical milestone collectors
and two test files that depend on the excluded private reference board are omitted.
No V5 source, governance artifacts, trading code or prior project acceptance reports
are part of this repository.
