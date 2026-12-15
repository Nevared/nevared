# Migration progress

## December 15, 2026

- Confirmed the existing Sites publication is public. Exported v1 commit c9fc3b32eaeaf2bc545ec9a9ce13c4b1e2dc50ef and preserved its static manifest in archive/. The tag original-sites-v1 preserves that export. All 13 application files were reproduced byte for byte. The original host injects a Cloudflare challenge script in served HTML. It is infrastructure-specific and absent from application source.
- The independent build adds a 404 page and Cloudflare header rules. No redesign, order data or external dependencies were introduced into the browser. Local test administration and order processing remain separate. No public contact form or video existed to migrate.
- Full-page Chrome screenshot hashes matched across all six original and rebuilt pages at widths 390 and 1440. Browser tests also checked 320 and 768 pixels. Navigation, reduced motion, the gallery, zero rentals, fees, plan subtotals and clipboard sharing passed. Local measurements are not a field performance score.
- Six Node tests passed, covering disabled checkout, lane eligibility, quotas, signed Stripe fixtures, refund and delay handling, and loopback SMTP. A separate Chrome test completed a simulated two-unit order through refund. No real payment or outbound email. Hosted Stripe and reader integration remain unverified.
- Recovered original files from their tag, cloned the local history to a separate directory, installed from the frozen lockfile and reproduced the independent build. Local release dry run passed. A live Cloudflare rollback has not been exercised.
- Inspected all 11 Cloudflare DNS records read-only. The apex and wildcard are parking records. No dedicated www record exists. Stored local comparison hashes for seven protected DNS record sets and confirmed a repeat match. No domain changes.
- The owner confirmed the Nevared business account in Chrome. Created private Nevared/nevared. A dedicated SSH key authenticates only this repository from the Mac.
- Uploaded 15 reviewed public files to https://nevared-preview.pages.dev with no custom domain. Anonymous HTTPS, the homepage hash, security headers, photo selection, calculator, plan sharing and mobile navigation were verified. Fixed a timing issue in the browser test by waiting for the planner to initialize before typing.
