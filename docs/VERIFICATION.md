# Verification of the portfolio snapshot

Checked locally on 2026-12-10, on the connected Mac with Node.js 26.7.0 and
npm 11.19.0. These results apply to the prepared source snapshot, not a public
deployment or commercial release.

| Check | Observed result |
| --- | --- |
| Dependency installation | Completed from the supplied lockfile with lifecycle scripts disabled |
| `npm run test:source` | 16 passed |
| `npm run audit:source` | Passed the existing selected source-pattern checks |
| `npm run check` | 0 errors, 0 warnings, 0 hints |
| `npm test` | 124 passed across 10 files |
| `npm run build` | Completed; 8 static pages and generated security headers |
| Selected Playwright tests | 10 passed |
| `npm audit --audit-level=high` | Exit 0; no high or critical advisories, 4 moderate package reports remain |

The selected browser run used `tests/e2e/site.spec.ts` and covered supporting
routes, mobile navigation, responsive geometry at 390 and 1440 pixels, draft
exclusion, reduced-motion behavior, real WebGL interaction, WebGL failure,
no-JavaScript behavior and the existing automated accessibility scan across the
main pages. This was a targeted run, not the entire repository test suite.
Automated accessibility checks do not establish complete accessibility conformance.
No visual baselines were created or approved.

The first browser launch was blocked by macOS process permissions before any
page opened. The subsequent authorized launch ran the 10 selected tests successfully.

## Dependency security changes

The original lockfile reported 1 high and 4 moderate affected-package entries.
This snapshot updates Astro from 7.4.2 to 7.5.0 and refreshes the existing `ws`
dependency resolutions to 7.5.15 / 8.23.2. Type checks, unit tests and the production
build were rerun after those changes.

The [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
and the direct [Astro attribute-injection advisory](https://github.com/advisories/GHSA-mh32-jxcr-mh9f)
no longer appear in the final audit. Four moderate affected-package entries remain
in the `astro → svgo → css-select → css-what` build-time SVG optimization chain.
They include [CSS selector injection](https://github.com/advisories/GHSA-4x64-245j-54h4)
and deeply nested selector parsing/serialization advisories. The available patched
parser uses a different major version than the parent's current declared range.
No forced major downgrade or dependency override was applied. Treat this as a
known dependency limitation; do not process untrusted SVG/CSS inputs with the
affected build tools. A clean high-severity threshold is not a claim of zero risk.

## Boundaries

The commercial release check remains blocked by missing verified domain/contact
configuration and pending approved policy text. This is expected for a local
portfolio snapshot. Docker was reviewed statically; a missing copy instruction
for the config's bundle-report import was added. Docker image execution,
deployment headers/TLS, Lighthouse performance, the full browser matrix and
owner-approved visual regression baselines were not verified in this work.

No source from V5, trading strategies or protected project evidence was copied.
See the separate publication review for the exact staged file count, secret scan
and publication approval boundary.
