const site = "https://nevared.com";
const preview = "https://v3.nevared.pages.dev";
const contact = "cristian@nevared.com";
const copy = {
  "Checkout ready": [
    "Your checkout link",
    "Payment has not yet been confirmed. Keep this link to check your order or continue payment.",
  ],
  "Delivery address received": [
    "Delivery details saved",
    "We’ll review shipping and tax for your requested equipment. No payment has been taken.",
  ],
  "Quote requested": [
    "We received your quote request",
    "We’ll review your equipment and shipping details. No payment has been taken. Keep this email for private access to your request.",
  ],
  "Request received": [
    "Thanks for contacting us",
    "Our team will review your message. Keep this email to follow the conversation.",
  ],
  "Quote approved": [
    "Your quote is ready",
    "Review the equipment, charges and dispatch dates below. Approval does not charge your card.",
  ],
  "Payment received · Order confirmed": [
    "Your order is confirmed",
    "We received your payment. We’ll send tracking details when your order ships.",
  ],
  "Shipment dispatched": [
    "Your order has shipped",
    "Your tracking details are below. Carrier scans may take time to appear.",
  ],
  "Shipment delay · Response needed": [
    "Please review your new dispatch date",
    "Use the private key from your original confirmation to accept the change or cancel.",
  ],
  "Revised dispatch accepted": [
    "Your dispatch date was updated",
    "We recorded your approval of the revised schedule.",
  ],
  "Request cancelled": [
    "Your request was cancelled",
    "No further action is needed.",
  ],
  "Cancelled · Refund requested": [
    "Your order was cancelled",
    "We requested a refund and will confirm when it succeeds.",
  ],
  "Refund confirmed": [
    "Your refund was issued",
    "Your bank may take additional time to post the credit to your original payment method.",
  ],
  "Support update": [
    "A reply from NevaRed support",
    "Our response is below. Reply to this email if you need more help.",
  ],
};
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function renderMail({ subject, body }, live) {
  if (live && subject.startsWith("NevaRed owner · "))
    return { subject, text: body, reply_to: contact };
  const label = subject.split(" · ").slice(1, -1).join(" · ");
  const [title, intro] = copy[label] || ["An update on your request", label];
  const marker = "\nReview your request at ";
  const i = body.lastIndexOf(marker);
  const details = (i < 0 ? body : body.slice(0, i)).trim();
  const key =
    i < 0 ? "" : body.slice(i).match(/\/tracking\/#([a-f0-9]{48})\n/)?.[1];
  const url = (live ? site : preview) + "/tracking/" + (key ? "#" + key : "");
  const note = live ? "" : "TEST ONLY · No real transaction or shipment";
  const help = key
    ? "Keep this link private."
    : "Use the key from your original confirmation.";
  const text = [
    note,
    title,
    intro,
    details,
    help,
    url,
    "Questions? Reply to " + contact,
  ]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
 <body style="margin:0;background:#eff4f1;font:16px/1.55 Arial,sans-serif;color:#14231d">
 <div style="max-width:580px;margin:auto;background:white">
 <div style="background:#08120f;color:white;padding:22px;font:bold 24px Arial;border-bottom:4px solid #46ef91"><img src="${site}/media/mark.png" alt="" width="36" style="vertical-align:middle"> NevaRed</div>
 <div style="padding:24px;overflow-wrap:anywhere;word-break:break-word">
 ${note ? '<strong style="color:#156642">' + note + "</strong>" : ""}
 <h1 style="font-size:25px;line-height:1.2">${escape(title)}</h1><p>${escape(intro)}</p>
 <div style="background:#f1f7f4;padding:16px;border-left:3px solid #21bd72">${escape(details).replaceAll("\n", "<br>")}</div>
 <p>${help}</p><a href="${url}" style="display:inline-block;padding:14px 20px;background:#46ef91;color:#08120f;font-weight:bold;border-radius:8px;text-decoration:none">View request</a>
 <p style="font-size:14px">Questions? Reply here or email <a style="color:#09613c" href="mailto:${contact}">${contact}</a>.</p></div></div></body></html>`;
  return {
    html,
    text,
    subject: (live ? "" : "[TEST] ") + subject,
    reply_to: contact,
  };
}
