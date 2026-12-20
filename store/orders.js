import prices from "./prices.js";
import { policies, equipment, showStationRate } from "./catalog.js";
export async function start({
  $,
  all,
  dollars,
  escape,
  api,
  stat,
  names,
  notice,
  cart,
  getPlan,
  save,
}) {
  async function openPayment(request) {
    const r = await request;
    const url = new URL(r.url);
    if (
      url.origin === "https://checkout.stripe.com" ||
      (location.hostname === "127.0.0.1" &&
        url.origin === location.origin &&
        url.pathname.startsWith("/practice/pay/"))
    ) {
      location.assign(url.href);
    } else throw Error("Unexpected payment destination.");
  }
  const form = $("#message,#order"),
    track = $("#track");
  const money = (n) => dollars(n / 100);
  if (form) {
    const order = form.id === "order",
      msg = form.querySelector("[role=status]"),
      button = form.querySelector("button");
    const direct = !!$("#quoteEstimate");
    if (direct) {
      const { model, plan, qty } = form.elements;
      const query = new URLSearchParams(location.search);
      for (const el of [model, plan])
        if ([...el.options].some((o) => o.value === query.get(el.name)))
          el.value = query.get(el.name);
      const n = +query.get("qty");
      if (Number.isInteger(n) && n > 0 && n <= 999) qty.value = n;
      const update = () => {
        form.querySelector(".planSelect").hidden = model.value !== "8";
        showStationRate(model, prices, qty.valueAsNumber, plan.value);
        const r = equipment(prices, model.value, qty.valueAsNumber, plan.value);
        $("#quoteFee").textContent = r
          ? (r.name ? r.name + " · " : "") +
            r.commission +
            "% of gross rentals. Processing is separate."
          : "";
        $("#quoteEstimate").textContent = !r
          ? "Check quantity"
          : r.total
            ? dollars(r.total) + " hardware estimate"
            : "Custom pricing";
      };
      form.addEventListener("input", update);
      update();
    }
    const info = document.createElement("p");
    info.className = "note";
    form.prepend(info);
    button.disabled = true;
    try {
      const c = await api("catalog");
      if (c.staging)
        info.textContent =
          "Private preview · Simulated requests only. Please omit personal details.";
      else if (c.mode === "closed")
        info.textContent =
          "We review requests manually. Check your email for confirmation and save your private tracking key.";
      if (order) {
        stat("checkout_start");
        const list = form.elements.batch;
        list.replaceChildren(
          ...c.batches.map(
            ({ month, start, end }) =>
              new Option(
                month === "made-to-order"
                  ? "Made to order · Ships within 2 months of payment"
                  : new Date(month + "-01T12:00Z").toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    }) + (start ? " · " + start + " to " + end : " · Target"),
                month,
              ),
          ),
        );
        const dispatch = list.closest("[data-dispatch]");
        if (dispatch) dispatch.hidden = list.options.length <= 1;
        if ($("#mode"))
          $("#mode").innerHTML =
            '<p class="note">' +
            (c.mode === "test"
              ? "Simulated checkout only. No money will be collected."
              : c.mode === "open"
                ? "Pay by card after approval."
                : "Quote requests only. No payment is due.") +
            "</p>";
      }
      button.disabled = false;
    } catch (e) {
      msg.textContent = e.message;
    }
    form.onsubmit = async (e) => {
      e.preventDefault();
      button.disabled = true;
      msg.textContent = "Submitting…";
      try {
        const data = Object.fromEntries(new FormData(form));
        const payload = {
          ...data,
          kind: order ? "order" : location.pathname.split("/")[1],
          cart: direct ? { [data.model]: +data.qty } : order ? cart : {},
          plan:
            direct && data.model === "8"
              ? data.plan
              : !direct && order && cart[8]
                ? getPlan()
                : undefined,
          shortQuote: order,
          agree: data.agree === "on",
          terms: policies,
        };
        // Reuse a nonce only for identical retries, even after a lost response.
        const hex = (bytes) =>
          Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify(payload)),
        );
        const pending = "pending-" + hex(new Uint8Array(digest));
        const nonce =
          sessionStorage.getItem(pending) ||
          hex(crypto.getRandomValues(new Uint8Array(24)));
        sessionStorage.setItem(pending, nonce);
        const res = await api("request", { ...payload, nonce });
        sessionStorage.removeItem(pending);
        if (order) {
          stat("quote_request");
          if (!direct) for (const id in cart) delete cart[id];
          save();
        }
        location.assign("/tracking/#" + res.key);
      } catch (e) {
        msg.textContent = e.message;
        button.disabled = false;
      }
    };
  }
  if (!track) return;
  const area = $("#record"),
    result = track.querySelector("[role=status]");
  let key = location.hash.slice(1) || sessionStorage.getItem("order-key");
  if (location.hash) history.replaceState(null, "", "/tracking/");
  async function view(action = "refresh", version) {
    result.textContent = "";
    area.replaceChildren();
    try {
      const o = await api("customer", { action, key, version });
      sessionStorage.setItem("order-key", key);
      track.hidden = true;
      const labels = {
        received: "Request received",
        quoted: "Your quote",
        paid: "Payment confirmed",
        delay: "Dispatch delayed",
        creating: "Preparing payment",
        pending: "Awaiting payment confirmation",
        shipped: "Dispatched",
        refunding: "Refund in progress",
        refunded: "Refund confirmed",
        cancelled: "Cancelled",
        expired: "Checkout expired",
        failed: "Payment failed",
        refund_review: "Refund under review",
      };
      const line = (k, v) =>
        `<div class="line row"><span>${escape(k)}</span><b>${escape(v)}</b></div>`;
      area.innerHTML = `<article class="panel record"><small>${o.staging ? "PREVIEW · " : ""}${escape(o.id)}</small><h2>${labels[o.status]}</h2>
 <div class="private-key"><p>Save this private key to see our replies at Order tracking. Anyone with the key can manage the request.</p><small>${escape(key)}</small><button class="plain" id="copyKey">Copy tracking key</button></div>
 ${
   o.needsAddress
     ? `<details><summary>Add delivery address for exact shipping</summary><form class="stack" id="delivery">${[
         ["street", "Street address"],
         ["city", "City"],
         ["state", "State or region code"],
         ["zip", "ZIP or postal code"],
         ["country", "Two-letter country code"],
       ]
         .map(
           ([name, label]) =>
             `<label>${label}<input required name="${name}" maxlength="${name === "country" ? 2 : 120}" value="${name === "country" ? "US" : name === "zip" ? escape(o.zip) : ""}"></label>`,
         )
         .join(
           "",
         )}<button class="btn">Save delivery address</button><p role="status"></p></form></details>`
     : ""
 }
 ${o.quoteTerms ? `<p><b>Approved configuration</b><br>${escape(o.quoteTerms)}</p>` : ""}
 ${o.originalEnd && o.originalEnd !== o.end ? line("Original dispatch deadline", o.originalEnd) : ""}
 ${o.resume ? '<button id="resume" class="btn">Resume checkout</button>' : ""}
 ${["paid", "delay", "shipped", "refunding", "refunded", "refund_review"].includes(o.status) ? '<button id="print" class="plain">Print order record</button>' : ""}
 ${o.lines.map((l) => line(l.qty + " × " + l.name, l.price !== null ? money(l.price * l.qty) : "By quote")).join("")}
 ${o.batch === "made-to-order" ? line("Made to order", o.end ? "Ship by " + o.end : "Ships within 2 months of payment, plus transit") : (o.batch ? line("Batch", o.batch) : "") + (o.start ? line("Dispatch", o.start + " to " + o.end) : "")}
 ${o.total != null ? line("Shipping", money(o.shipping)) + line("Tax", money(o.tax)) + line("Total", money(o.total)) : ""}
 ${o.reply ? `<p>${escape(o.reply)}</p>` : ""}${o.tracking ? line("Shipment tracking", o.tracking) : ""}
 ${o.status === "delay" ? `<p>We propose shipping by ${escape(o.proposed)}. Accept before ${escape(o.respondBy)} UTC or cancel for a full refund. Without your consent, we’ll cancel and issue a refund.</p><button class="btn" id="accept">Accept revised date</button>` : ""}
 ${o.pay ? `<label class="consent"><input type="checkbox" id="agree"><span>I agree to the full payment of ${money(o.total)}, <a href="/shipping/">dispatch window</a>, <a href="/terms/">terms and conditions</a>, <a href="/preorders/">preorder agreement</a>, <a href="/refunds/">refund policy</a> and the <a href="/agreement/">listed plan commission on gross rentals plus separate payment processing</a>.</span></label><button class="btn" id="pay" disabled>${o.staging ? "Simulate checkout" : "Pay with Stripe"} · ${money(o.total)}</button>` : o.status === "quoted" ? "<p>No payment is available for this quote. Contact us to review availability.</p>" : ""}
 ${["quoted", "received", "pending", "paid", "delay"].includes(o.status) && o.kind === "order" ? '<button class="plain" id="cancel">Cancel ' + (["paid", "delay"].includes(o.status) ? "and refund" : "request") + "</button>" : ""}
 <details><summary>History</summary>${o.history.map(([t, label]) => line(new Date(t).toLocaleDateString(), label)).join("")}</details><div class="actions"><button class="plain" id="refresh">Refresh status</button><button class="plain" id="forget">Clear this session</button></div></article>`;
      if (o.status === "paid" && !sessionStorage.getItem("paid-" + o.id)) {
        stat("purchase");
        sessionStorage.setItem("paid-" + o.id, "1");
      }
      if ($("#delivery"))
        $("#delivery").onsubmit = async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            submit = form.querySelector("button");
          submit.disabled = true;
          try {
            await api("customer", {
              action: "address",
              key,
              version: o.version,
              ...Object.fromEntries(new FormData(form)),
            });
            await view();
          } catch (error) {
            form.querySelector("p").textContent = error.message;
            submit.disabled = false;
          }
        };
      if ($("#print")) $("#print").onclick = () => window.print();
      if ($("#resume"))
        $("#resume").onclick = async (e) => {
          e.currentTarget.disabled = true;
          try {
            await openPayment(
              api("customer", { key, version: o.version, action: "resume" }),
            );
          } catch (error) {
            notice(error.message);
            await view();
          }
        };
      $("#refresh").onclick = () => view();
      $("#forget").onclick = () => {
        sessionStorage.removeItem("order-key");
        location.replace("/tracking/");
      };
      $("#copyKey").onclick = async () => {
        try {
          await navigator.clipboard.writeText(key);
          notice("Key copied.");
        } catch {
          notice("Select the key to copy it.");
        }
      };
      if ($("#accept")) $("#accept").onclick = () => view("accept", o.version);
      const cancel = $("#cancel");
      if (cancel) {
        cancel.onclick = () => {
          if (!["paid", "delay"].includes(o.status)) {
            if (confirm("Cancel this request?")) view("cancel", o.version);
            return;
          }
          const panel = document.createElement("section");
          panel.setAttribute("role", "group");
          panel.setAttribute("aria-label", "Confirm cancellation");
          panel.innerHTML = `<p>Cancel order ${escape(o.id)} and refund ${money(o.total)} to the original payment method?</p>
            <div class="actions"><button type="button" class="btn ghost" id="keepOrder">Keep order</button>
            <button type="button" class="btn" id="confirmRefund">Confirm ${money(o.total)} refund</button></div>`;
          cancel.hidden = true;
          cancel.disabled = true;
          cancel.after(panel);
          const keep = $("#keepOrder");
          keep.onclick = () => {
            panel.remove();
            cancel.hidden = false;
            cancel.disabled = false;
            cancel.focus();
          };
          $("#confirmRefund").onclick = () => view("cancel", o.version);
          keep.focus();
        };
      }
      if (o.pay) {
        $("#agree").onchange = (e) => ($("#pay").disabled = !e.target.checked);
        $("#pay").onclick = async (e) => {
          e.target.disabled = true;
          try {
            await openPayment(
              api("checkout", {
                key,
                version: o.version,
                agree: $("#agree").checked,
              }),
            );
          } catch (err) {
            notice(err.message);
            await view();
          }
        };
      }
    } catch (e) {
      result.textContent = e.message;
      track.hidden = false;
    }
  }
  track.onsubmit = (e) => {
    e.preventDefault();
    key = track.elements.key.value.trim();
    view();
  };
  if (key) await view();
}
