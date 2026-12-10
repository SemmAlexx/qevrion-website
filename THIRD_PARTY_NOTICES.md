# Third-party components and assets

## Application dependencies

Dependencies are installed from `package-lock.json`; `node_modules` and compiled
dependency bundles are not included in this source repository.

| Direct dependency | Version in lockfile | Declared license |
| --- | --- | --- |
| Astro | 7.5.0 | MIT |
| Astro React integration | 7.1.1 | MIT |
| React / React DOM | 19.3.1 | MIT |
| React Three Fiber | 9.8.2 | MIT |
| Three.js | 0.185.1 | MIT |
| Tailwind CSS / Vite integration | 4.3.3 | MIT |
| GSAP | 3.15.0 | GSAP Standard No Charge License |

GSAP has its own license, rather than MIT. Its published terms cover website
animation and contain restrictions on competing visual animation builders.
This project implements website animation. Review the
[official GSAP license](https://gsap.com/community/standard-license/) before
reusing it in a different product. Terms were checked on 2026-12-10.

[The lockfile license inventory](docs/DEPENDENCY_LICENSES.csv) lists every locked
package, including platform-specific optional packages. It is a metadata inventory,
not a substitute for each package's complete license terms. The dependency tree
also includes MPL-2.0 tools and optional LGPL-licensed libvips/Sharp binaries.
Those dependencies are installed separately and have not been modified or vendored
in this source snapshot. A future binary/container distribution needs its own
dependency notices and license review.

## Bundled font

`src/assets/fonts/cormorant-garamond-latin-400.woff2` is Cormorant Garamond.
The original copyright notice and SIL Open Font License 1.1 are preserved
in `src/assets/fonts/OFL.txt`.

## Illustrations and branding

The cinematic PNGs and planet texture are AI-generated illustrations according
to the existing local generation records. Their hashes and roles are listed
in `src/assets/cinematic/ASSETS.json`. Detailed generation records and the private
concept board are excluded. These illustrations are separate from the real
browser screenshots in `docs/images/`.

No external client logos, customer data or third-party stock image collections
are bundled. The original project's source and branding rights have not been
independently established by this technical review; owner approval is required
before public publication. This file does not grant rights to the branding or art.
