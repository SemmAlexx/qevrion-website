# Product management

Copy `src/data/products/schema-example.json` to a new JSON file, choose a unique ID and slug, and replace all illustrative content with verified product facts. Leave its status `draft` while preparing it. Do not change the example’s status to publish illustrative content.

The schema is `src/lib/product-schema.ts`. Every field is validated during Astro’s build. Inventory checks run first to prevent duplicate IDs/slugs and missing image files.

| Field | Required / behavior |
| --- | --- |
| `id`, `slug` | Unique lowercase hyphen-separated identifiers. Slug determines `/products/{slug}/`. |
| `name`, `tagline`, `description` | Verified product information, rendered as escaped text |
| `category` | `ai`, `automation`, `scrapers`, `desktop`, `mobile`, `saas`, `developer` |
| `version` | Semantic version; required when checkout is offered |
| `platforms` | At least one of Web, Windows, macOS, Linux, iOS, Android |
| `features` | Array of title/description objects; at least one |
| `screenshots` | Local `/images/products/…` files with meaningful alt text, width, height |
| `price` | Optional amount in major currency units, currency USD/EUR/GBP/UAH, billing `one-time`/`monthly`/`yearly`; required for checkout |
| `purchaseProviders` | Array of unique provider IDs, names, types and verified HTTPS URLs |
| `documentation` | Optional verified HTTPS URL |
| `publicationStatus` | `draft`, `coming-soon`, `published`, or `archived` |
| `featured`, `order` | Optional promotion and sort order |
| `seo` | Required title and description |

For a verified Lemon Squeezy listing, set a provider’s `type` to `lemon-squeezy`, give it a clear name, and paste the real checkout URL from the authorized merchant dashboard. For another marketplace use `marketplace`; for another approved direct purchase provider use `direct`. Never generate or guess a checkout URL. No merchant credentials belong in product files.

`draft` is excluded from public output. Local draft preview is available with `QEVRION_PREVIEW_DRAFTS=true` and no public origin. `coming-soon` publicly announces a product, so it also requires business approval and cannot contain purchase links. `published` enables verified purchase links if supplied. `archived` removes the listing and route; redirect strategy for previously public products must be decided before archiving.

Before publishing an actual product: verify content, pricing, checkout destination, platform support, screenshots, licenses, privacy/refund terms and support contacts; run schema tests, build, and browser checks. Update the default catalog E2E expectation from zero records to the approved record set. No frontend component change is required to display the new record.
