# frontend/app/(landing)/org

Design notes moved out of code comments. Keyed by file and the line of code each note sat above.
Update the entry when you change the code it describes.

## page.tsx

### `export const metadata: Metadata = pageMeta("Run your training program on your own tenan...`

Like app/(landing)/page.tsx, this is a descendant of the root layout, so the
root layout's `%s | {name}` title template applies normally here.

### `const contactEmail = supportContactEmail();`

Plan questions go to support. The privacy mailbox (DPA_CONTACT_EMAIL) is only for data agreements; without a support
address the button opens /contact.

### `const tiers = await getPublicPricingTiers("org").catch(() => []);`

Degrade, don't crash — same as app/(landing)/page.tsx: an empty tiers array renders
the pricing section with no cards. Branding already swallows its own errors.
