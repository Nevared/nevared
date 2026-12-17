# NevaRed transactional email

**December 17, 2026 · Active on nevared.com.** Release `a5861fb` on production and main contains only email changes relative to `73b7c94`. Protected v3 uses the same commerce code. Checkout remains closed. A notification only fires when its underlying event occurs.

## Delivery evidence

Each of nine separate preview messages arrived once in the authorized Gmail inbox. Gmail assigned all nine the Inbox and Updates labels. The protected preview generated the request and support response through normal actions. Seven sample notices used the same notification builder, D1 outbox and live transport with fictional event data. The temporary manager-only sample action was removed before production. The underlying transitions were also exercised in local tests.

| Event | Preview Gmail | Live site Gmail |
| --- | --- | --- |
| Quote request | Received | Received once after an identical replay |
| Approved quote | Received | No live approval |
| Paid preorder | Received | No live payment |
| Order status update | Revised dispatch accepted | No live dispatch |
| Shipping confirmation | Received with fictional tracking number | No shipment |
| Shipping delay | Received with sample schedule and decision deadline | No shipment |
| Cancellation | Cancellation with refund requested | Unpaid test request cancelled |
| Refund confirmation | Received | No money moved |
| Support response | Received | Received |

The three production messages came from a single internal request which was cancelled after the reply. No pending or exhausted production outbox entries remained at inspection. The 40 older staging rows remained isolated. No test was addressed to another customer.

- Gmail reported SPF, DKIM for notify.nevared.com and DMARC pass for all 12 messages. All had plain text, HTML, the expected tracking host and Zoho Reply-To. The private fragment in each initial confirmation matched the corresponding request. Later updates use the tracking page and ask for the original key.
- Chrome displayed all nine delivered preview HTML messages at 320, 390 and 640 pixels without horizontal overflow. All 27 logos loaded. The private fragment was masked for these layout checks. In Gmail the actual production button opened the tracking page, which removed the fragment. The live status lookup confirmed cancellation. This does not test a carrier scan or every mail client.
- Node verification passed 37 tests on the release, including simulated HTTP 503 recovery, unchanged retry payload and idempotency key, parallel claim exclusion, stale IDs, stage isolation, replay, and escaping. Tracked-file audit passed. The standalone end-to-end suite stopped at its headless Chrome launch. The browser checks above used the open Chrome session.
- No real bounce or provider outage was induced. Gmail acceptance is specific to this inbox. Check provider logs for later bounces and complaints. Never retry hard bounces automatically.

## Configuration

Resend Free currently costs $0 for up to [100 daily and 3,000 monthly emails](https://resend.com/pricing) across both environments. Monitor total messages, not orders. No upgrade or automatic purchase was authorized. The existing Zoho mailbox handles replies at cristian@nevared.com. ZeptoMail is a separate credit-based service and is not used.

| Cloudflare Pages variable | Preview | Production |
| --- | --- | --- |
| MAIL_MODE | test | production |
| MAIL_KEY | Encrypted NevaRed Preview key | Encrypted NevaRed Production key |
| MAIL_FROM | orders@notify.nevared.com | orders@notify.nevared.com |
| TEST_INBOX | Encrypted owner address | Absent |

Both keys are sending-only for notify.nevared.com. Keep them out of Git, browser bundles, reports and chat. For rotation, create a replacement with the same restrictions in [Resend](https://resend.com/api-keys), replace only the matching Pages secret, redeploy the matching branch, verify delivery and revoke the old key. Verify the selected environment before saving. Keep preview deployments limited to trusted branches.

Only three records were added with approval. The public DKIM TXT is at resend._domainkey.notify, and DNS-only CNAMEs rsend.notify and send.notify point respectively to rsend.forge.rmta.net and send.forge.rmta.net. Resend verified the domain. All 12 preexisting Cloudflare entries remained. The seven protected DNS sets matched the saved baseline, including Zoho MX, root TXT, DKIM, DMARC, NS, DS and ACME. Preserve these records during recovery.

## Retry and recovery

The existing order transaction inserts the notice in D1. The dispatcher claims at most five due rows per run with a conditional update. The outbox retains failed items and their attempt counts. The mail_attempts table records the latest outcome, time and provider reference without message bodies or recipient addresses. Provider acceptance alone does not prove receipt.

Requests, customer activity, catalog checks, manager activity, webhooks and maintenance runs trigger eligible retries. Backoff starts at one minute, doubles up to one hour and stops after eight claims. There is no new independent timer. During idle periods run the manager's reconciliation action if an attempt is due. The existing scheduled maintenance Worker remains a separate deployment step. Do not enable payment automation as part of email recovery.

The same outbox ID supplies the [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Sending stops at 23 hours from creation, inside the provider's 24-hour window. The dispatcher excludes unversioned legacy rows and mismatched environments. The preview recipient must also match TEST_INBOX. Do not delete or reinsert uncertain sends, change payloads mid-retry or replay old backups into a live sender.

Inspect Delivery issues in the manager and compare the provider dashboard before a manual retry. Correct credentials or quota problems first. Verify non-delivery before retrying an exhausted item after its final cooldown. Expired items require manual investigation and are never automatically reissued. A hard bounce requires address correction. Provider-side post-acceptance events are monitored in Resend, not synchronized back to D1.

To stop sending, revoke the affected key and remove MAIL_MODE and MAIL_KEY from that environment before redeployment. Keep checkout closed. Verify the queue and reconcile uncertain items before restoring delivery. Never roll back to the old Zoho transport with Resend credentials set.
