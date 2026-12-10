# QEVRION — Interactive 3D Website

An Astro, React and TypeScript website with an interactive Three.js planet,
scroll-driven storytelling and a file-based product catalog. This repository is
a portfolio snapshot of an existing local implementation, currently in development.

![QEVRION homepage in a real desktop browser](docs/images/home-desktop.png)

## Implemented in this snapshot

- Static HTML pages with React islands for the hero and storytelling scenes.
- A textured WebGL planet with pointer interaction, rotation, reset and motion controls.
- Static artwork when JavaScript or WebGL is unavailable, plus reduced-motion handling.
- Responsive navigation with keyboard support.
- A Zod-validated JSON catalog with categories, search, sorting and URL state.
- Separate local draft previews; drafts and example checkout links are excluded from the standard build.
- Metadata, robots and sitemap generation controlled by the configured site origin.
- Generated Content Security Policy hashes and an optional static Nginx container setup.
- Existing Node, Vitest and Playwright checks, retained from the original project.

The current public catalog is deliberately empty. The only supplied product record
is an illustrative draft used for development and tests. This snapshot does not
demonstrate completed products for sale, payments, user accounts or a backend.
Contact uses a configured `mailto:` link. Policy pages contain pending-content notices.

## Run locally

Use Node.js 24 or another version satisfying `package.json` (`>=22.23.4`).
The verification environment for this snapshot is recorded in
[verification notes](docs/VERIFICATION.md).

```sh
npm ci
cp .env.example .env
npm run dev
```

Open the loopback URL printed by Astro. No API key is required. Leave `SITE_URL`
and `PUBLIC_CONTACT_EMAIL` unset for a local review. Without a verified site origin,
pages use `noindex` and robots disallows crawling.

```sh
npm run build
npm run preview
```

To inspect the illustrative draft locally:

```sh
QEVRION_PREVIEW_DRAFTS=true npm run dev
```

This mode adds a draft banner and uses a separate output directory. Combining it
with a public `SITE_URL` is rejected.

## Review the implementation

| Area | Main files |
| --- | --- |
| Homepage and static routes | `src/pages/` |
| React/WebGL islands | `src/components/HeroExperience.tsx`, `HeroScene.tsx`, `StoryExperience.tsx` |
| Motion and catalog enhancement | `src/scripts/` |
| Catalog validation and visibility | `src/lib/product-schema.ts`, `src/lib/products.ts` |
| Structured content | `src/data/products/` |
| Styling and responsive layout | `src/styles/` |
| Automated checks | `tests/`, `scripts/` |

See the [architecture](docs/ARCHITECTURE.md),
[demo walkthrough](docs/DEMO.md), and
[product content guide](docs/PRODUCT_MANAGEMENT.md).

## Verification

```sh
npm run test:source
npm run audit:source
npm run check
npm test
npm run build
```

Browser checks require a compatible Chromium installation:

```sh
npx playwright install chromium
npm run test:e2e -- --update-snapshots=none
```

See [browser verification](tests/e2e/README.md) for scope and limitations.
Screenshots in this README are captures of the local website, not generated mockups.
The cinematic artwork inside the website is AI-generated illustration, documented
in [asset notes](src/assets/cinematic/README.md).

## Status and rights

This is a development portfolio, with no production-readiness or public deployment
claim. Approved policy text, a verified domain and a support mailbox are still
required for a commercial release. `npm run release:check` intentionally blocks
release while those requirements remain unresolved.

No project-wide open-source license has been selected. See [license status](LICENSE.md)
and [third-party notices](THIRD_PARTY_NOTICES.md). Original private reports,
local configuration, caches, build output and development history are excluded.
