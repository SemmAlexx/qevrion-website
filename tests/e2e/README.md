# Browser checks

Build first with `npm run build`. Install Chromium with
`npx playwright install chromium`, or provide an existing compatible executable
through `PLAYWRIGHT_EXECUTABLE_PATH`.

Run `npm run test:e2e -- --update-snapshots=none`. The configured server binds
to loopback port 4341. The existing tests cover routes, navigation, responsive
layout, catalog state, draft exclusion, WebGL interaction and fallback scenarios.
Read the individual test names for exact scope.

Visual comparison tests explicitly skip when approved references are absent.
Do not treat candidate screenshots or skipped comparisons as a visual-regression
pass. Private concept-board-dependent milestone comparisons are excluded from
this portfolio snapshot.

`npm run test:preview` builds the isolated local draft and checks its detail pages.
`npm run test:built` requires both production and draft builds; it checks the
actual preview server over HTTP. These are distinct from deployed TLS and header
verification, which has not been performed for this snapshot.
