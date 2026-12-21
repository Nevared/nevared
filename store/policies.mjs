import config from "../pricing.json" with { type: "json" };

export const leadTime =
  "We sell equipment by preorder. Allow up to 2 months from payment for us to ship your order. Carrier transit time is additional.";
export const shippingNotice = `${leadTime} <a href="/shipping/">Shipping policy</a>`;

const delay =
  'If we cannot meet the agreed ship date, we’ll contact you before the deadline with a new date and a choice. Accept the change in <a href="/tracking/">order tracking</a> or cancel for a full refund. We require your express consent for each extension. If you decline, miss the response deadline or we cannot offer a revised date, we’ll cancel the unshipped order and refund it in full.';
const battery =
  'Contact <a href="/support/">support</a> before returning any power bank or station with batteries. Tell us if a battery is damaged, defective or recalled. Do not put a suspect battery in ordinary return mail. Do not ship it until you receive instructions for that battery, packaging and carrier.';
const fee = `${config.plans.starter.commission}% of gross rental revenue for NevaRed 8 Starter or ${config.plans.standard.commission}% for Standard. Other models retain the ${config.softwarePercent}% rate`;

export const groups = {
  "Equipment and orders": [
    "terms",
    "preorders",
    "shipping",
    "refunds",
    "warranty",
  ],
  "Operating a station": ["earnings", "agreement", "rentals", "venues"],
  "Privacy and data": ["privacy", "retention", "security"],
};

export const policies = {
  terms: [
    "Terms and conditions",
    "These terms cover the NevaRed website, quote requests and equipment purchases. You can request a quote without making a purchase.",
    [
      "Who provides each service",
      "The seller on your written quote handles the equipment purchase. Confirm its legal name, address and support contact before paying. Your service provider and the operator identified on a guest receipt may be different businesses. A financing inquiry is not a credit application, financing approval or reservation.",
    ],
    [
      "Using the site",
      "Provide accurate contact and delivery information. If you act for a business, you must have authority to do so. Use only your own tracking credentials. Do not interfere with service, access another customer’s records or misrepresent your affiliation with NevaRed.",
    ],
    [
      "What you’re buying",
      'Photos and specifications show reference configurations. Before you pay, verify the seller’s details, items, quantities, included components, destination, shipping charges, taxes and dispatch window in your order documents. Prices are in US dollars. See <a href="/pricing/">NevaRed 8 pricing</a> for the exact quantities covered by each plan. Other quantities require a written quote. Check the written <a href="/warranty/">warranty terms</a> for your kit before paying.',
    ],
    [
      "Placing an order",
      'A quote request is free and reserves no inventory. To place an order when checkout is available, review your order or approved quote, accept the terms and pay through Stripe. Keep your confirmation. The <a href="/preorders/">preorder agreement</a>, <a href="/shipping/">shipping policy</a> and <a href="/refunds/">refund and cancellation policy</a> apply to your purchase.',
    ],
    [
      "Operating the equipment",
      'You arrange the site, permissions, installation, maintenance and compliance with local requirements. Buying hardware does not activate a merchant account or grant rights to the NevaRed brand. Review the <a href="/agreement/">software service agreement</a> and <a href="/earnings/">business risks</a> before committing.',
    ],
    [
      "Records and changes",
      'The <a href="/privacy/">privacy policy</a> describes how we use your details. Keep a copy of the terms you accept. Later site updates apply to future transactions. A change to a confirmed order requires agreement. Nothing here limits rights you cannot waive under applicable law. Contact <a href="/support/">support</a> with your order number to raise a concern.',
    ],
  ],
  preorders: [
    "Preorder agreement",
    leadTime,
    [
      "Requesting a quote",
      "We prepare NevaRed 8 stations to order. We review your selection, shipping destination and timing before payment. Sending a request does not take payment, hold stock or start the shipping clock.",
    ],
    [
      "Review your quote",
      'Download the <a href="/downloads/equipment-schedule.pdf">equipment quote checklist (fillable PDF)</a>. Save the quoted items, coverage, shipping terms and costs. If the quote does not match your selection, ask for a correction before accepting it. A change in plan, quantity or address may change pricing.',
    ],
    [
      "Before payment",
      'Review your equipment, accessories, delivery address, warranty, freight, tax, total price and shipping timeframe. Ask us to correct any errors first. Check the <a href="/agreement/">software fees</a> separately. You can decline the quote without charge.',
    ],
    [
      "Confirming a preorder",
      'When checkout is available, the full approved amount is due at checkout. An unfinished checkout can expire. For made-to-order equipment, your order record will show the ship-by date once payment is confirmed. Check <a href="/tracking/">order tracking</a> before retrying an interrupted payment. The confirmed dispatch window is the commitment for your order.',
    ],
    [
      "Changing or canceling",
      'Contact us to request a change. A new quote may be needed for a different address or kit. You can <a href="/refunds/">cancel for a full refund</a> any time before dispatch, including after agreeing to a delay.',
    ],
    ["If the date changes", delay],
  ],
  shipping: [
    "Shipping policy",
    leadTime,
    [
      "When the clock starts",
      'The shipping period starts when you pay for the confirmed <a href="/preorders/">preorder</a>. A free quote request starts no countdown. We confirm the dispatch window before payment. Shipping means handing the order to the carrier. The carrier’s delivery estimate depends on your destination.',
    ],
    [
      "Where we ship",
      "Standard ground shipping is free for orders of 1, 3, 5 or 10 NevaRed 8 stations on Starter or Standard to eligible street addresses in the contiguous US and DC. Florida orders require sales tax review before payment. Other destinations, PO boxes, military addresses, mixed carts, custom quantities and larger stations require individual review. We confirm any freight charge before payment.",
    ],
    [
      "Preparation and tracking",
      'We plan to consolidate orders, inspect and configure equipment in the US, then ship domestically. Check your address before confirming. After dispatch, check <a href="/tracking/">order tracking</a> for shipment details. Report a missing, damaged or incorrect item through <a href="/support/">support</a> with the order number, carrier reference and any available photos. Contact us before moving a shipment with suspected battery damage.',
    ],
    ["Shipping delays", delay],
    ["Battery returns", battery],
  ],
  refunds: [
    "Refund and cancellation policy",
    "You can cancel an equipment preorder for a full refund any time before we hand it to the carrier.",
    [
      "Cancel a request or preorder",
      'Open <a href="/tracking/">order tracking</a> with your private key, select the cancellation option and confirm when prompted. If you cannot access the record, contact <a href="/support/">support</a> immediately with your order number and email. A free quote has no charge to refund.',
    ],
    [
      "Refund amount and timing",
      "For a canceled, unshipped paid order we refund the full amount, including shipping and taxes, to the original payment method. We issue the refund promptly, within seven working days of cancellation or sooner where required. Tracking distinguishes a pending refund from a confirmed refund. Your bank may take additional time to post the credit.",
    ],
    [
      "Refund follow-up",
      'Check the latest entry in <a href="/tracking/">tracking</a>. If the status stays pending or you see two charges, send support your order number, transaction dates and amounts. Never send a card number or private tracking key.',
    ],
    ["Missed shipping dates", delay],
    [
      "After dispatch",
      'For damage, defects, missing deliveries or a return request, provide your order number, the affected item and a description. Keep the packaging if safe. We review the issue under the order terms, <a href="/warranty/">warranty</a> and applicable law. We’ll explain available remedies, any return costs and next steps before you send anything. A change-of-mind return after shipping requires approval unless the law gives you that right.',
    ],
    ["Returning batteries", battery],
    [
      "Rental charges",
      'For a rental charge, contact the operator on the receipt. See the <a href="/rentals/">rental customer agreement</a>.',
    ],
  ],
  warranty: [
    "Warranty policy",
    "Coverage depends on the exact station and components you order. Review the written warranty for your kit before paying.",
    [
      "Before you order",
      'Request a copy of each applicable written warranty before paying and save it with your quote. The <a href="/downloads/equipment-schedule.pdf">equipment checklist (PDF)</a> helps compare terms. It does not replace a warranty. A station, battery and reader may have different terms. <a href="/support/">Ask about your configuration</a> before committing.',
    ],
    [
      "What to check",
      'Ask for a copy through <a href="/contact/">contact</a> or call us before checkout. Confirm the warrantor, start date, duration, exclusions, claim deadlines, available remedies and responsibility for parts, labor and freight. Check the cabinet, power banks, cables, power supply and reader separately.',
    ],
    [
      "Scope of coverage",
      "This page explains the claims process. It does not set a universal warranty period. The written terms for each item describe coverage for defects, wear, loss, accidental damage and modifications. Any rights you have under applicable law remain in force.",
    ],
    [
      "Request service",
      'Send <a href="/support/">support</a> your order number, model, serial number if available, a description of the issue and when it began. We’ll review the applicable coverage and explain inspection, repair, replacement or refund options and any charges before you proceed.',
    ],
    ["Safe returns", battery],
  ],
  earnings: [
    "Earnings and business opportunity disclosure",
    "You may receive no rentals and lose your investment. NevaRed does not promise revenue, profit, payback or resale value.",
    [
      "What the purchase includes",
      'You buy the equipment in your order or approved quote. You find and negotiate your own <a href="/venues/">venue arrangements</a>. NevaRed does not provide placements, accounts, customers, exclusive territories, a buyback or a guaranteed market for your equipment.',
    ],
    [
      "Reading the calculator",
      `The <a href="/calculator/">calculator</a> uses hypothetical inputs. The defaults and demo figures are fictional examples. They do not represent actual or typical operator results. Gross revenue multiplies stations, daily rentals per station, operating days and the average charge. The calculator deducts processing and any venue share entered. NevaRed charges ${fee}. The in-person example rounds processing to the nearest cent per paid rental. An entered venue percentage also uses gross revenue. Neither fee reduces the base for the other. Verify your reader pricing and subtract any costs you have not entered.`,
    ],
    [
      "Costs and uncertainty",
      "Annualized figures repeat a sample month twelve times. Payback divides listed hardware cost by monthly revenue after the deductions shown. Neither measure accounts for shipping, tax, insurance, installation, internet, electricity, labor, refunds, lost packs, repairs or downtime. Actual profit can be negative even when the calculator shows positive revenue.",
    ],
    [
      "Before committing",
      "Verify foot traffic, demand, return availability and costs yourself. Test a zero-rental scenario. Obtain independent business and legal advice. Any transaction-specific disclosures required by law must be provided separately before commitment within the applicable time limits.",
    ],
  ],
  agreement: [
    "Software service agreement",
    "NevaRed Operator is a demonstration. The following terms apply only if you and NevaRed activate service under a separate written order.",
    [
      "Completing the order",
      'Use the <a href="/downloads/service-schedule.pdf">operator service order (fillable PDF)</a> to identify each station and plan. Attach the applicable terms and a fee schedule. Both parties should resolve blanks and sign the same version before activation. Completing this worksheet alone cannot turn on software or payments.',
    ],
    [
      "Access and scope",
      "The service order identifies the operator, authorized stations, features, start date, support and term. During that term you may use the enabled tools for your own rental business. Keep access limited to authorized staff. Do not resell access, bypass controls or interfere with other accounts. The demo uses simulated data and cannot dispense a power bank or process a rental.",
    ],
    [
      "Fees and statements",
      `The software and service fee is ${fee}. Payment processing is separate. The commission does not apply to equipment purchases. No mandatory monthly software subscription is planned. The service order must specify how refunds, disputes, tax and other adjustments affect settlement, when fees are due and who handles payouts. Report statement errors with the transaction reference.`,
    ],
    [
      "Upgrading individual stations",
      `You may request Standard for selected Starter stations for a one-time payment of $${config.upgrade} per station. The lower commission applies only to future rentals after confirmation for that station. A request alone does not change your rate or authorize a payment.`,
    ],
    [
      "Operator responsibilities",
      'You arrange compatible equipment, connectivity, merchant approval and venue permission. Display the rate, authorization amount, return deadline and maximum charges before obtaining consent. Provide <a href="/rentals/">rental terms</a>, honor returns and resolve customer complaints. Collection of a non-return charge can fail.',
    ],
    [
      "Service and data",
      'Use only data needed to operate rentals and protect customer records. Report suspected misuse promptly. We may restrict compromised access while investigating. The <a href="/privacy/">website privacy policy</a> covers this site. Confirm the data responsibilities for your deployment before collecting rental information.',
    ],
    [
      "Ending service",
      "Follow the notice and termination provisions of the signed order. Stop new rentals, provide a way to return outstanding packs, settle balances and handle remaining disputes. Arrange any permitted export of records before access ends. Contact support for service or billing questions.",
    ],
  ],
  rentals: [
    "Rental customer agreement",
    "This site does not start a rental. These terms apply when a participating station operator presents them to you and you agree to the displayed rental details.",
    [
      "Before you agree",
      "Check the operator’s name and contact details, compatible return stations, time zone, rate, billing increments, free period, unlock fee, taxes, maximum charge, due time and any non-return fee. Only charges disclosed and accepted before the rental apply. If a detail is missing, contact the operator before proceeding.",
    ],
    [
      "Reading the price",
      "For example, at $3 per 30 minutes a one-hour rental costs $6 before any other disclosed charges. The operator must explain how partial periods are billed, when any hold becomes a charge and how a non-return amount interacts with the rental limit. The example does not set the rate at every location.",
    ],
    [
      "Authorization and pickup",
      "Use a payment method you are authorized to use. A temporary hold can reduce available funds. Your bank controls release timing. Rental time starts when a pack is successfully dispensed. If nothing is released, report the failed pickup immediately so the operator can verify it and reverse any incorrect charge.",
    ],
    [
      "Use and return",
      "Keep the pack intact and use it only for charging compatible devices. Stop using a damaged pack and notify the operator. Return it to an available compatible dock by the stated deadline. Confirm the return on the display or receipt and save the time and station ID. Billing stops at the verified return time.",
    ],
    [
      "Full dock or missing confirmation",
      "If the station is full, offline or fails to register the return, contact the operator immediately for another return option. Keep the pack secure until instructed. Provide the station ID and time so the operator can check the return and correct the rental duration.",
    ],
    [
      "Non-return and disputes",
      "If you keep a pack past the deadline, the operator may apply the agreed non-return charge subject to the displayed limits. Contact the operator on your receipt about a late return, incorrect charge or refund. Provide the rental reference and times. Never send card numbers or security codes. Your statutory rights remain in effect.",
    ],
  ],
  venues: [
    "Venue partnership agreement",
    "This agreement takes effect only when a venue and an independent station operator sign a placement schedule incorporating these terms. NevaRed does not arrange locations.",
    [
      "Preparing the schedule",
      'Download the <a href="/downloads/venue-schedule.pdf">venue placement schedule (fillable PDF)</a>. Identify the exact installation point and who handles returns when the site is closed. Attach these terms and any additional pages. Resolve open items before either party signs.',
    ],
    [
      "Parties and placement",
      "The signed schedule must name the parties, authorized contacts, address, placement area, equipment, access hours, start date and term. The venue permits installation only in that area. Each party remains independent and cannot bind the other. No exclusivity applies unless agreed in writing.",
    ],
    [
      "Equipment and site",
      "Record equipment ownership and condition at installation. The operator supplies, installs, maintains and removes the station and handles rentals and customer support. The venue provides agreed space, power and service access. Assign connectivity costs, permits, insurance, accessibility and responsibility for damage in the schedule.",
    ],
    [
      "Compensation",
      "Record any fixed rent or revenue share, calculation base, treatment of taxes, refunds, fees and chargebacks, statement frequency, payment dates and dispute process. Neither party promises a minimum rental volume. Share only the records necessary to verify amounts due.",
    ],
    [
      "Safety and interruptions",
      "The venue reports outages, damage or safety concerns to the operator and may suspend access for safety. The operator handles inspection, repairs, affected customer returns and billing corrections. Neither party may use the other’s branding without permission.",
    ],
    [
      "Termination and removal",
      "Set renewal, notice, default and cure periods, removal deadline and final settlement date in the schedule. On exit the operator must manage open rentals, remove equipment by appointment and restore the agreed area. Both parties must reconcile outstanding amounts and protect retained records.",
    ],
    [
      "Signing",
      "Each authorized representative must sign and date the same schedule, include their name and title, and keep a copy with these terms. Visiting this page or requesting a quote creates no placement agreement.",
    ],
  ],
  privacy: [
    "Privacy policy",
    "NevaRed uses information from this website to respond to you, prepare quotes, manage orders and protect the service.",
    [
      "Information we receive",
      "Forms collect your name, email and message. Hosting requests include venue details. Equipment requests include your postal code, selected items, plan, quantities, shipping schedule and terms acknowledgment. We collect your full address for exact shipping. We keep replies, status history, shipment details and applicable payment and refund references. Hosting and security systems process technical information including IP address, request time and route.",
    ],
    [
      "Site measurement",
      "Cloudflare may collect performance metrics. Our storefront can count visits to public pages and actions such as starting a demo or using the calculator. These counters exclude names, private keys, form responses and full URLs. We skip those browser counts when Global Privacy Control or Do Not Track is enabled. We count submitted requests separately from order records.",
    ],
    [
      "On your device",
      'Your cart uses local browser storage. Shared cart links include items, plan and quantities. Session storage helps retry submissions and open private order records. Anyone with a tracking key can access and manage the request. Use “Clear this session” in <a href="/tracking/">tracking</a> on a shared device. Clearing site data also removes your local cart.',
    ],
    [
      "Service providers",
      "Cloudflare hosts the site and order database. Resend delivers transactional emails and Zoho handles mailbox replies. When payment is available, Stripe collects card details on its hosted checkout. Carriers receive necessary shipping details for fulfillment. We may disclose records to meet legal obligations or address fraud. This site uses no advertising trackers.",
    ],
    [
      "Your choices",
      'Use <a href="/contact/">contact</a> to request access, correction or deletion, or to ask about a privacy decision. Include the email used and any relevant order number. We may need to verify your identity and retain records required by law. Never include a private key or card details.',
    ],
    [
      "Scope and storage",
      'This notice covers the storefront and related correspondence. Check the operator’s notice before using a rental station. See our <a href="/retention/">data retention policy</a> and <a href="/security/">security policy</a> for storage and reporting details.',
    ],
  ],
  retention: [
    "Data retention policy",
    "Retention depends on the record, the purpose it serves and applicable legal obligations. Website records do not have a single automatic deletion date.",
    [
      "Requests and correspondence",
      "We use quote details and support history to respond, follow up, verify what was offered and resolve disputes. A canceled request can remain in our records. When reviewing deletion requests we consider outstanding issues, evidence needed for claims and required business records.",
    ],
    [
      "Orders and payments",
      "Order history, accepted terms, dispatch changes, payment references, refund records and related messages may be needed through fulfillment, warranty, tax, accounting and dispute periods. A legal hold can extend retention. After those needs end, records should be deleted or de-identified.",
    ],
    [
      "Technical and local records",
      "Site activity reports cover 30 UTC calendar days. Older daily action counts are cleared during subsequent collection. Order records follow the separate process above. The application uses short-lived, hashed request counters to limit abuse. Expired counters are cleared during later activity. Email delivery records help investigate failed notices. Service providers and recovery copies can have separate retention periods. Browser cart data remains until removed or cleared. Tracking credentials may remain in the current tab session.",
    ],
    [
      "Request a review",
      'Contact us through the <a href="/privacy/">privacy request process</a>. Clearing local data does not delete a submitted request. Keep any receipts you need before requesting deletion. We’ll explain any records that must be retained.',
    ],
  ],
  security: [
    "Security policy",
    "Protect your order link as you would a password. Anyone with its key can view the request and may be able to change or cancel it.",
    [
      "Website safeguards",
      "The public site uses HTTPS, separate management access, hashed tracking-key lookups and request limits. The tracking page removes the key from the address bar after opening a record. No service can eliminate every risk.",
    ],
    [
      "Protect your details",
      "Open order tracking from nevared.com and verify the address before entering your key. Keep confirmation emails private. Never post a tracking link, forward a key or send full card details through support. On a shared device clear your tracking session and sign out of your email. Use only the payment page opened from your verified order when checkout is enabled.",
    ],
    [
      "Report an incident",
      'If a link is exposed, a message looks suspicious or an order changes unexpectedly, <a href="/contact/">contact NevaRed</a> promptly. Include the order number, time and a description. Redact private data from any evidence. For suspected card misuse, contact the card issuer directly.',
    ],
    [
      "Response",
      "We review reports, assess affected records, take steps to contain unauthorized access and provide notices as required by law. Report a suspected website issue privately without accessing another person’s data.",
    ],
  ],
};
