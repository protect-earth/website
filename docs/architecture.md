# Architecture Overview

This document gives a high-level map of how data and pages are structured in the website.

## Runtime Stack

- Astro for static site generation and routing
- Content collections for structured markdown/data
- External APIs/Notion integrations through local scripts

## Main Repository Areas

- src/pages: route definitions and page composition
- src/components: reusable UI components
- src/layouts: layout wrappers and shared page structure
- src/content: markdown content collections
- src/data: data files loaded into collections
- public: static assets
- src/assets: localized/generated image folders
- scripts: content sync pipelines with optional image localization

## Content Collections

The active collection configuration is in src/content.config.ts.

Current conceptual collections:

- articles
- members
- press
- siteMeta
- siteUpdates

## Data Flow

### Sites

1. Site metadata and relationships are stored in content files.
2. Site pages resolve data from collections and API data.
3. Map rendering uses PUBLIC_MAPBOX_TOKEN at runtime.

### Site Updates

1. sync-site-updates.js reads Notion database records.
2. Markdown files are written to src/content/site-updates.
3. Localizes photo URLs into src/assets/site-updates.

### Site Images

1. sync-sites.js creates/updates site markdown stubs.
2. sync-sites.js with --replace-images downloads and optimizes image assets.
3. Content frontmatter is updated to local image paths.

### Sponsorship Store

The sponsor page is generated at build time from Shopify Storefront API products and
collections. Only available products with product type `Sponsorship` are included.
Collections appear as product categories; available sponsorship products outside a
collection appear under "Other products". Configure the public Shopify environment
variables in `.env.example` and rebuild to publish catalogue changes. The Trees and
Biodiversity descriptions fall back to copy from the existing shop homepage because
its theme text is not available as collection descriptions in the Storefront API.
Adding a collection description in Shopify overrides that fallback.
Product pages show the Shopify image gallery, with thumbnails and an enlarged view.
The enlarged view displays an image's Shopify alt text as a caption when available.
Recurring sponsorship is offered only for variants with a recurring Shopify selling
plan; products requiring a plan cannot be purchased as a one-off.
The sponsor catalogue excludes the legacy `monthly-tree-subscription` product.
Product purchase options separate personal sponsorship from gifts. The
one-time/monthly toggle applies to both when a recurring plan is available. Switching
between sponsorship options resets recipient details and quantity.

The tours page displays available Shopify products with product type `Event` in the
`tours` collection. Shopify gift cards are listed separately at `/tours/gifts`.
Each product has a detail page with its Shopify description, image gallery, options
and prices. Tour ticket purchases are disabled unless `FEATURE_ALLOW_TOUR_PURCHASE`
is set to `true` at build time; rebuild after changing it. Gift vouchers remain
available and can be added to the same cart as sponsorships.
Tour products must have exactly two Shopify options named `Date` and `Ticket type`;
include the year and start time in each date value. Visitors choose a date and
the number of tickets of each type; matching variants are added to the cart. Each
date/ticket-type combination has its own inventory: divide the total capacity
between ticket types. Shopify enforces inventory at checkout; availability on
these statically generated pages reflects the last build.
Tour tickets must be available as one-time purchases, not require a selling plan.

## Operational Notes

- Keep scripts and collection schemas aligned.
- If output paths change, update both script behavior and collection loaders.
- Keep docs in sync with code changes to reduce onboarding friction.
