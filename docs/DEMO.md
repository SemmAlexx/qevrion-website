# Local demo walkthrough

1. Install dependencies and start the site using the root README.
2. Open the homepage at the printed loopback address. Review the layered artwork,
   text and actual HTML links before interacting with the 3D scene.
3. With normal motion preferences, wait for the planet to load. Drag it and try
   rotation, reset and pause. With reduced motion enabled, the static view appears
   first and the visitor can explicitly request 3D.
4. Scroll through the storytelling and discipline sections. Resize the viewport
   or open a mobile browser to inspect navigation and stacking.
5. Open Products. The default catalog contains zero published products; use its
   category, search and reset controls without interpreting the empty state as
   a functioning store.
6. For the draft-detail layout, start a separate local run with
   `QEVRION_PREVIEW_DRAFTS=true` and visit `/products/schema-example/`.
   The record is explicitly illustrative and has no checkout.
7. Visit Contact and the policy pages. They accurately show unconfigured contact
   information or pending approved text.

`docs/images/home-desktop.png`, `home-mobile.png` and `catalog-desktop.png`
are captured from the standard local build. They are evidence of the visible
implementation at capture time, not proof of a deployed commercial service.
