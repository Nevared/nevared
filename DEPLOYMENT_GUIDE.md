> **Historical snapshot — superseded by [docs/OPERATIONS.md](docs/OPERATIONS.md) and [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).** Older `nevared-preview.pages.dev` and manual-quote-only references are obsolete.

# V3 deployment

Use [V3-LAUNCH.md](V3-LAUNCH.md) for the current release gates, secrets, database, testing, cost and recovery steps. V3 uses Pages Functions and D1. Keep its v3 branch separate until review. Never deploy a protected preview directly onto the public hostname without configuring production first. Production serves V3 in manual quote mode at 9a2c719. The historical static instructions below apply to v1.

For V3 staging, build with Node 24 and the frozen lockfile. Use the following on the business Mac after allowing the deployment to propagate.

```sh
node tools/verify.mjs
node tools/audit.mjs
REVIEW=1 node tools/remote-check.mjs https://v3.nevared.pages.dev
REVIEW=1 QUICK=1 node tests/public-check.mjs https://v3.nevared.pages.dev
REVIEW=1 node tools/measure.mjs https://v3.nevared.pages.dev
```

Only use WRITE_FIXTURES=1 with fictional records on the isolated preview and mail off. The main preview requires its own browser review after merging. The production host is the canonical apex. Verify domain-check.mjs and dns-check.mjs along with the production file manifest after a release.

---
# Historical v1 operations

# Deployment and recovery

## Recommended setup

Use Cloudflare Pages Free for the six-page static storefront. The original site runs no hosted APIs. The independent [preview](https://nevared-preview.pages.dev/) contains only the public dist files. It is public and marked noindex. Keep the [original site](https://nevared.cristiancraft.chatgpt.site/) available until the migration is verified. The private repository is [Nevared/nevared](https://github.com/Nevared/nevared). Only reviewed public assets belong in dist.

The preview is a separate direct upload project. Cloudflare does not allow [switching Direct Upload to Git integration](https://developers.cloudflare.com/pages/get-started/direct-upload/). The separate Git-integrated [nevared project](https://nevared.pages.dev/) automatically builds production from the production branch and previews from main. The direct upload is a fixed copy and does not follow Git pushes. Limit the [Cloudflare GitHub app](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) to this one repo. No deployment credential needs to be stored in GitHub. Avoid the default automatic production branch until production is selected explicitly.

## Workflow

1. Work locally in this Desktop folder. Run node tools/verify.mjs. Have the owner review the preview and approve the change. Keep unreviewed changes out of GitHub.
2. Stage explicit reviewed paths, inspect git diff --cached and git status, run node tools/audit.mjs, commit, and push main to origin. No force pushes. Check that the remote SHA matches the intended commit.
3. Git-integrated Pages configuration uses the root directory, no framework, Node 24, build command `node tools/verify.mjs --build-only`, output directory `dist`. Keep development dependencies available. The build runs the exporter, public file and link checks and six Node tests. Browser checks run locally. Use main for staging builds and production as the [production branch](https://developers.cloudflare.com/pages/configuration/branch-build-controls/). Preview URLs can be public. Review only fictional examples.
4. Verify the staging URL and check its SHA in Cloudflare. Run `node tools/remote-check.mjs https://STAGING-HOST`, `node tests/public-check.mjs https://STAGING-HOST` and `node tools/measure.mjs https://STAGING-HOST`. Use the origin without a trailing slash. Check photo rendering, CSP and noindex. Ensure that the owner approves the exact build before promotion.
5. For a dry run, on clean main use `node tools/release.mjs --check "$(git rev-parse HEAD)"`. After explicit production approval only, use `node tools/release.mjs --publish-approved FULL_REVIEWED_COMMIT_ID`. This verifies the local version, checks origin/main and pushes that revision to production without force. Branch pushes outside this helper can bypass local checks. Keep production writes restricted. Confirm the deployed revision and repeat smoke tests before closing a release. No automatic DNS changes.
6. Record the approved hash, time, URL, tests and rollback target in PROGRESS.md. Do not remove noindex or enable payments as part of ordinary deployment. At marketing launch review canonical URLs, robots policy, sitemap and share previews separately.

## Live domains and verification

The primary URL is [nevared.com](https://nevared.com/). The [main preview](https://main.nevared.pages.dev/) automatically follows main. The [production mirror](https://nevared.pages.dev/) follows production. The owner approved both [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) and the scoped redirect on December 15, 2026.

| Name | Before cutover | Current |
| --- | --- | --- |
| @ | uixie.porkbun.com, DNS only, 10 minutes | nevared.pages.dev, proxied CNAME, automatic TTL and apex flattening |
| www | Inherited the parking wildcard | nevared.pages.dev, proxied CNAME, automatic TTL |
| * | uixie.porkbun.com, DNS only, 10 minutes | Unchanged |
| Mail, verification and delegation | Zoho and existing settings | Unchanged |

Porkbun remains the registrar. Keep amber.ns.cloudflare.com and michael.ns.cloudflare.com, DNSSEC and Cloudflare security settings. Preserve MX, SPF, Zoho verification, zmail._domainkey, _dmarc and both _acme-challenge TXT records. The pre-change BIND export and comparison hashes are private on the original Mac under .local/zone-before.txt and .local/protected-dns.json. Never publish these files. Show proposed DNS changes and obtain approval before any future edits.

The active Single Redirect in ops/redirect.json sends HTTP and www to the HTTPS apex, preserving the path and query. Keep the [certificate verification path](https://developers.cloudflare.com/pages/configuration/debugging-pages/) excluded so Cloudflare can validate both domains. Never replace the entire zone ruleset. No zone-wide SSL changes are required.

After each release, run `node tools/domain-check.mjs` for DNSSEC and redirects, then `node tools/remote-check.mjs https://nevared.com`, `node tests/public-check.mjs https://nevared.com` and `node tools/measure.mjs https://nevared.com` against the production checkout. On the original Mac, `node tools/dns-check.mjs` compares hashes for the seven protected DNS record sets with their pre-migration values. These checks do not test mail delivery.

## Recovery

- To inspect the original published export without overwriting work, create a new folder outside this checkout and run `git archive original-sites-v1 archive/dist | tar -xf - -C /path/to/empty-folder`. This snapshot contains the historical public files. Use the independent migration tag for the runnable project.
- To recover the whole project, clone the private repository into a new folder, switch to a known-good tag on a recovery branch, install locked dependencies and run full verification. The GitHub tag independent-v1 identifies the first independent build. An approved git revert on main preserves history. Test and promote it through the same steps. Never reset or overwrite user edits.
- For an incident, use the affected project's [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) to a retained successful production deployment after approval. Preview deployments cannot be selected. If there is no earlier production build, redeploy the known-good export. Align Git before any further promotion. A code rollback does not restore database changes.
- If the domain cutover fails, stop releases, check the saved zone and obtain approval for any DNS rollback. Disable only the new NevaRed redirect and detach the approved Pages hostnames as part of an authorized reversal. Restore only the apex parking CNAME with its original DNS-only 10-minute TTL and remove only the new www record to restore wildcard inheritance. This restores parking. The original Sites link remains separately available.
- The Desktop checkout uses a repository-only SSH deploy key. The private key lives outside the checkout. If the Mac is compromised, revoke NevaRed Desktop Git in this repository's deploy key settings. Never share keys or copy them with project archives.

## Expected costs and growth

- The static hosting target is $0 per month on Pages Free. [Static requests](https://developers.cloudflare.com/pages/functions/pricing/) are free and unlimited. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) include 500 builds per month, one concurrent build, 20,000 files and 25 MiB per file. GitHub private source storage fits the free personal workflow. Existing domain renewal and Zoho charges continue under their own plans. No paid service was requested.
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) includes 100,000 free dynamic requests per day and 10 ms CPU per invocation. Workers Paid starts at $5 per account monthly with 10 million requests and 30 million CPU milliseconds included, then $0.30 and $0.02 per respective additional million. Storage, email, monitoring, authentication and payment processing can incur separate costs. Recheck rates and obtain approval before spending.
- Pages serves the commercial storefront. For real ecommerce, add an authenticated Workers API with a durable order database, signed Stripe webhooks, background retries, a transactional email provider and audited role-based administration. Migrate the local Node SQLite and SMTP prototype deliberately. Use an appropriate gateway if the machine protocol requires persistent device connections. Evaluate Stripe Connect, merchant onboarding, payment reconciliation and per-rental fee rounding before automatic collection. Marketplace trading and performance verification need their own authorization and fraud controls.
- Workers Static Assets is a strong alternative as dynamic endpoints grow. [Netlify Free](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) has a shared 300-credit monthly allowance. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is limited to noncommercial personal use. Neither offers an advantage for this small static migration on an existing Cloudflare zone.
