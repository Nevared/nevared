import { calculateTax, destinations } from "./tax.js";
import prices from "./prices.js";
import {
  policies,
  equipment,
  showStationRate,
  bundle,
  groundStates,
  deliveryRoute,
} from "./catalog.js";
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
  async function openPayment(request, beforeRedirect) {
    const r = await request;
    const url = new URL(r.url);
    if (
      url.origin === "https://checkout.stripe.com" ||
      (location.hostname === "127.0.0.1" &&
        url.origin === location.origin &&
        url.pathname.startsWith("/practice/pay/"))
    ) {
      beforeRedirect?.();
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
      form.addEventListener("input", (e) => {
        if ([model, plan, qty].includes(e.target)) update();
      });
      update();
    }
    let purchase = null;
    let turnstileWidget = null;
    let turnstileToken = "";
    let turnstileActive = false;
    const mountTurnstile = (sitekey) => {
      if (!sitekey) return;
      turnstileActive = true;
      const host = document.createElement("div");
      host.className = "turnstileBox";
      button.before(host);
      const showFallback = () => {
        if (turnstileWidget !== null || host.querySelector(".turnstileFallback"))
          return;
        const warn = document.createElement("p");
        warn.className = "turnstileFallback";
        warn.textContent =
          "Verification widget couldn’t load. Allow challenges.cloudflare.com in your browser or email cristian@nevared.com / call +1 (786) 493-4396.";
        host.append(warn);
      };
      const render = () => {
        if (!window.turnstile || turnstileWidget !== null) return;
        turnstileWidget = window.turnstile.render(host, {
          sitekey,
          action: "request",
          theme: "dark",
          callback: (token) => (turnstileToken = token),
          "expired-callback": () => (turnstileToken = ""),
          "error-callback": () => (turnstileToken = ""),
        });
      };
      if (window.turnstile) render();
      else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = render;
        script.onerror = showFallback;
        document.head.append(script);
        setTimeout(showFallback, 12000);
      }
    };
    const info = document.createElement("p");
    info.className = "note";
    form.prepend(info);
    button.disabled = true;
    try {
      const c = await api("catalog");
      if (c.turnstileSiteKey) mountTurnstile(c.turnstileSiteKey);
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
        const summary = $("main .intro"),
          title = summary.querySelector("h1"),
          eyebrow = summary.querySelector(".kicker"),
          copy = summary.querySelector("p"),
          initial = [
            "Request a quote.",
            "Equipment · Free quote",
            "No payment or reservation. Start with your ZIP code and add a delivery address later for exact shipping and tax.",
            "Request my free quote",
          ],
          consent = form.querySelector("[data-action-copy]"),
          postal = form.elements.zip.closest("label"),
          note = form.elements.message.closest("label");
        const fields = document.createElement("div");
        fields.className = "deliveryFields";
        const detail = document.createElement("div");
        detail.className = "orderBreakdown";
        detail.setAttribute("aria-live", "polite");
        form.querySelector(".consent").before(detail);
        const eligibleMode =
          ["open", "test"].includes(c.mode) &&
          list.options[0]?.value === "made-to-order";
        let checkout = false;
        const routeOrder = (reset = false) => {
          const selection = direct
            ? { [form.elements.model.value]: form.elements.qty.valueAsNumber }
            : cart;
          const plan = direct ? form.elements.plan.value : getPlan();
          const item =
            eligibleMode &&
            list.value === "made-to-order" &&
            bundle(prices, selection, plan);
          if (checkout !== !!item || reset) form.elements.agree.checked = false;
          checkout = !!item;
          summary.closest(".buyLayout")?.classList.toggle("isBuying", checkout);
          if (direct)
            document.title = checkout
              ? "Checkout · NevaRed 8"
              : "Request a quote · NevaRed";
          purchase = null;
          detail.hidden = !item;
          note.hidden = !!item;
          if ($("#mode")) $("#mode").textContent = "";
          if (!item) {
            fields.remove();
            form.elements.county?.closest("label").remove();
            title.textContent = initial[0];
            eyebrow.textContent = initial[1];
            copy.innerHTML = initial[2];
            button.textContent = initial[3];
            consent.textContent = "This request is free.";
            if ($("#cartFee")) $("#cartFee").hidden = false;
            return;
          }
          if (!fields.isConnected) {
            fields.innerHTML = `<label>Delivery state<select name="state" autocomplete="address-level1" required><option value="">Choose state</option>${groundStates.map((s) => '<option value="' + s + '">' + s + "</option>").join("")}<option value="other">Other destination · Request a quote</option></select></label>
            <label>Street address<input name="street" autocomplete="street-address" maxlength="120" required placeholder="Street and unit number"></label>
            <label>City<input name="city" autocomplete="address-level2" maxlength="120" required></label>`;
            postal.before(fields);
            const countyBox = document.createElement("label");
            countyBox.innerHTML =
              'Delivery county<select name="county"></select><small>For ZIP codes in multiple counties, select the county of the street address.</small>';
            postal.after(countyBox);
          }
          const state = form.elements.state.value,
            other = state === "other";
          for (const k of ["street", "city"]) {
            form.elements[k].disabled = other;
            form.elements[k].closest("label").hidden = other;
          }
          const florida = state === "FL",
            county = form.elements.county,
            zip = form.elements.zip.value.trim();
          county.disabled = !florida;
          county.required = florida;
          county.closest("label").hidden = !florida;
          const choices = florida ? destinations(zip) : [];
          if (county.dataset.zip !== zip || county.dataset.state !== state) {
            county.dataset.zip = zip;
            county.dataset.state = state;
            county.replaceChildren(...choices.map((n) => new Option(n, n)));
            if (choices.length !== 1)
              county.prepend(
                new Option(
                  choices.length
                    ? "Select delivery county"
                    : "Enter a valid Florida ZIP",
                  "",
                  true,
                  true,
                ),
              );
          }
          county.nextElementSibling.hidden = choices.length < 2;
          const calc = calculateTax(
            state,
            zip,
            county.value,
            item.total * 100,
            selection[8],
          );
          const amount = dollars(item.total);
          const total = calc ? money(item.total * 100 + calc.tax) : "";
          if (!other)
            purchase = {
              purchase: "card",
              country: "US",
              subtotal: item.total * 100,
              expectedTax: calc?.tax,
            };
          title.textContent = other ? "Request a quote." : "Checkout";
          eyebrow.textContent = "NevaRed 8 · " + item.name;
          copy.textContent = other
            ? "We’ll review shipping and taxes for your destination."
            : "Free standard shipping to street addresses in the contiguous US and DC. Florida sales tax is calculated from the delivery county.";
          if (!direct) {
            $("#cartFee").hidden = true;
            $("#mode").textContent =
              "Ships within 2 months of payment, plus transit. " +
              item.name +
              " · " +
              item.commission +
              "% of gross rental revenue. Payment processing is separate.";
          }
          if (direct)
            $("#quoteEstimate").textContent = amount + " hardware subtotal";
          detail.innerHTML = other
            ? "<p>We’ll confirm freight and tax before you pay.</p>"
            : `<div class="line"><span>${selection[8]} × NevaRed 8 · ${item.name}</span><b>${amount}</b></div>
            <div class="line groundLine"><span>Standard shipping</span><b>Free</b></div>
            <div class="line"><span>Sales tax${florida && calc ? " · " + calc.bps / 100 + "%" : ""}</span><span>${!state ? "Select a state" : !calc ? (choices.length ? "Select county" : "Check ZIP") : calc.tax ? money(calc.tax) : "$0.00"}</span></div>
            <div class="line orderTotal"><strong>${!state || !calc ? "Subtotal" : "Total"}</strong><strong>${total || amount}</strong></div>
            <p class="note">Each kit includes eight power banks, a reader, a US adapter and activated rental software. <a href="/warranty/">One-year limited warranty</a> · You pay warranty shipping. Cancel for a full refund before shipment. No change-of-mind returns after shipment except as required by law.</p>`;
          button.textContent = other
            ? "Request a quote"
            : state && calc
              ? "Continue to Stripe · " + total
              : "Continue to payment";
          consent.textContent = other
            ? "This request is free."
            : "I confirm my delivery address and agree to the purchase terms and the " +
              item.commission +
              "% rental commission. I’ll confirm payment on Stripe.";
        };
        form.addEventListener("input", (e) => {
          if (
            [
              "model",
              "plan",
              "qty",
              "batch",
              "state",
              "zip",
              "county",
            ].includes(e.target.name)
          )
            routeOrder(true);
          else if (["street", "city", "zip"].includes(e.target.name))
            form.elements.agree.checked = false;
        });
        form.addEventListener("cartchange", () => routeOrder(true));
        routeOrder();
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
          cart: direct ? { [data.model]: +data.qty } : order ? { ...cart } : {},
          plan:
            direct && data.model === "8"
              ? data.plan
              : !direct && order && cart[8]
                ? getPlan()
                : undefined,
          shortQuote: order && !purchase,
          ...(purchase || {}),
          agree: data.agree === "on",
          terms: policies,
        };
        if (purchase) {
          for (const field of ["street", "city", "zip"])
            payload[field] = payload[field].trim();
          if (
            payload.state === "FL" &&
            !calculateTax(
              "FL",
              payload.zip,
              payload.county,
              payload.subtotal,
              payload.cart[8],
            )
          )
            throw Error(
              "Enter your delivery ZIP and confirm the Florida county.",
            );
          const route = deliveryRoute(prices, payload);
          if (
            !/\d/.test(payload.street) ||
            !/[a-z]/i.test(payload.street) ||
            !/[a-z]/i.test(payload.city)
          )
            throw Error(
              "Check the street number, street name and city before payment.",
            );
          if (route === "mismatch")
            throw Error(
              "Check that your delivery state matches your ZIP code.",
            );
          if (route !== purchase.purchase)
            throw Error(
              "Use a US street address and ZIP code. For other addresses, choose Other destination to request a quote.",
            );
          delete payload.message;
        }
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
        if (turnstileActive && turnstileWidget === null)
          throw Error(
            "Verification check didn’t load. Allow challenges.cloudflare.com or email cristian@nevared.com / call +1 (786) 493-4396.",
          );
        const res = await api("request", {
          ...payload,
          nonce,
          ...(turnstileWidget !== null ? { turnstileToken } : {}),
        });
        if (payload.purchase === "card") {
          sessionStorage.setItem("order-key", res.key);
          msg.textContent = "Opening secure checkout…";
          try {
            const current = await api("customer", {
              action: "refresh",
              key: res.key,
            });
            if (
              !current.pay ||
              !current.direct ||
              current.total !== payload.subtotal + payload.expectedTax
            ) {
              sessionStorage.removeItem(pending);
              location.assign("/tracking/");
              return;
            }
            await openPayment(
              api("checkout", {
                key: res.key,
                version: current.version,
                agree: true,
              }),
              () => {
                if (!direct) {
                  for (const id in cart) delete cart[id];
                  save();
                }
                sessionStorage.removeItem(pending);
              },
            );
          } catch (err) {
            sessionStorage.removeItem(pending);
            msg.innerHTML =
              escape(
                err?.message ||
                  "Could not open checkout right now. Your request was saved.",
              ) + ' <a href="/tracking/">Open order tracking →</a>';
            button.disabled = false;
          }
          return;
        }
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
      } finally {
        if (turnstileWidget !== null && window.turnstile) {
          turnstileToken = "";
          try {
            window.turnstile.reset(turnstileWidget);
          } catch {}
        }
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
        quoted: o.direct ? "Your checkout" : "Your quote",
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
        disputed: "Under review",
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
 ${o.freeGround && o.total == null ? "<p>Free standard shipping. We’ll email you when your total including sales tax is ready.</p>" : ""}
 ${o.total != null ? line("Shipping", o.freeGround ? "Free" : money(o.shipping)) + line("Tax", money(o.tax)) + line("Total", money(o.total)) : ""}
 ${o.reply ? `<p>${escape(o.reply)}</p>` : ""}${o.tracking ? line("Shipment tracking", o.tracking) : ""}
 ${o.status === "delay" ? `<p>We propose shipping by ${escape(o.proposed)}. Accept before ${escape(o.respondBy)} UTC or cancel for a full refund. Without your consent, we’ll cancel and issue a refund.</p><button class="btn" id="accept">Accept revised date</button>` : ""}
 ${o.pay ? `<label class="consent"><input type="checkbox" id="agree"><span>I agree to the full payment of ${money(o.total)}, <a href="/shipping/">dispatch window</a>, <a href="/terms/">terms and conditions</a>, <a href="/preorders/">purchase agreement</a>, <a href="/refunds/">refund policy</a> and the <a href="/agreement/">listed plan commission on gross rentals plus separate payment processing</a>.</span></label><button class="btn" id="pay" disabled>${o.staging ? "Simulate checkout" : "Pay with Stripe"} · ${money(o.total)}</button>` : o.status === "quoted" ? "<p>No payment is available for this quote. Contact us to review availability.</p>" : ""}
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
