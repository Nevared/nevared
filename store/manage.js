export function start({ $, all, escape: esc, api, names, notice, dollars }) {
  const form = $("#login"),
    dash = $("#dashboard");
  let token = "",
    view = "Requests",
    data,
    orders = [];
  let idle;
  const resetIdle = () => {
    clearTimeout(idle);
    if (token) idle = setTimeout(() => location.reload(), 15 * 60 * 1000);
  };
  for (const event of ["pointerdown", "keydown", "scroll"])
    window.addEventListener(event, resetIdle, { passive: true });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  const input = (key, label, value = "", type = "text") =>
    `<label>${label}<input type="${type}" name="${key}" value="${esc(value)}" ${type === "number" ? 'min="0" step="1"' : ""} required></label>`;
  const action = (name, label) =>
    `<button class="btn ghost" data-action="${name}">${label}</button>`;
  const submit = (name, label, fields) =>
    `<form class="adminRow" data-submit="${name}">${fields}<button class="btn">${label}</button></form>`;
  const cents = (k, l, v) =>
    `<label>${l}<input type="number" name="${k}" value="${esc(v)}" min="0" step="1" data-cents required><small data-cents-preview>${v === "" || v == null ? "" : "= " + dollars(Number(v) / 100)}</small></label>`;
  async function send(body = { action: "list" }) {
    dash.inert = true;
    try {
      const response = await api("manage", body, token);
      data = response;
      orders = body.cursor ? [...orders, ...data.orders] : data.orders;
      form.hidden = true;
      draw();
      if (data.errors?.length)
        notice("Reconcile manually · " + data.errors.join(", "));
      else if (body.action !== "list")
        notice("Saved. Check the updated status.");
    } catch (e) {
      if (form.hidden) notice(e.message);
      else form.querySelector("[role=status]").textContent = e.message;
    } finally {
      dash.inert = false;
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    token = form.elements.secret.value;
    resetIdle();
    form.reset();
    send();
  };
  const skus = Object.keys(names).filter((x) => !Number(x) && x !== "custom");
  function batches(c) {
    const months = Object.keys(c.batches).filter((k) => k !== "made-to-order");
    const id = $("#month")?.value || months[0] || "2027-02",
      b = c.batches[id] || { capacity: {}, used: {} };
    const rolling = c.batches["made-to-order"];
    return `<section class="row"><h2>Made-to-order NevaRed 8</h2>
    <p>${rolling?.enabled ? "Enabled" : "Off"} · ${rolling?.used?.[8] || 0} units allocated. Review each kit, destination, freight and tax before approving a quote. Ship within two months of payment. Changing this setting invalidates unpaid made-to-order quotes.</p>
    ${submit("madeToOrder", rolling?.enabled ? "Pause made-to-order quotes" : "Enable made-to-order quotes", "")}
    </section><div class="split"><div><h2>Batches</h2><label>Choose month or add another<input type="month" id="month" value="${esc(id)}"></label>
 ${submit(
   "batch",
   "Save batch",
   input("cutoff", "Cutoff · 00:00 UTC", b.cutoff, "date") +
     input("start", "Dispatch start", b.start, "date") +
     input("end", "Dispatch end", b.end, "date") +
     ["8", ...(names[4] || b.used[4] ? ["4"] : []), ...skus]
       .map((k) =>
         input(
           "qty-" + k,
           (names[k] || "Legacy station " + k) +
             " capacity · " +
             (b.used[k] || 0) +
             " allocated",
           b.capacity[k] || 0,
           "number",
         ),
       )
       .join("") +
     '<label class="consent"><input name="enabled" type="checkbox" ' +
     (b.enabled ? "checked" : "") +
     ">Enable batch for quotes</label>",
 )}</div>
 <div><h2>Accessories</h2><p>Use zero to disable. Approve compatibility and freight individually.</p>${skus.map((k) => submit("accessory", "Save price", `<input type="hidden" name="sku" value="${k}">` + cents("cents", names[k] + " · unit cents", c.accessories[k] || 0))).join("")}</div></div>`;
  }
  function deliveries() {
    if (!data.deliveryIssues?.length) return "";
    return `<details><summary>Delivery issues · ${data.deliveryIssues.length} shown</summary>${data.deliveryIssues.map((m) => `<p>${esc(m.subject)} · ${m.tries} attempts</p>${m.tries >= 8 ? `<button class="plain" data-action="retryMail" data-mail="${esc(m.id)}" ${m.due > Date.now() ? "disabled" : ""}>Retry verified unsent message</button>` : `<small>Retry after ${esc(new Date(m.due).toLocaleString())}</small>`}`).join("")}</details>`;
  }
  function record(o) {
    const order = o.kind === "order";
    return `<article class="panel record" data-id="${o.id}"><small>${o.id} · ${esc(o.kind)} · ${esc(o.status)} · ${new Date(o.created).toLocaleString()}</small><h2>${esc(o.name)}</h2><p>${esc(o.email)}<br>${esc([o.street, o.city, o.state, o.zip, o.country].filter(Boolean).join(", "))}</p>
 <p>${esc(o.message)}</p>${order && !o.street ? "Awaiting delivery address" : ""}${order ? `<b>${o.batch === "made-to-order" ? "Made to order" : esc(o.batch)} · ${o.lines.map((l) => l.qty + " × " + esc(l.name) + (l.price ? " · " + dollars((l.qty * l.price) / 100) : " · By quote")).join(", ")}</b>` : ""}
 ${o.total != null ? `<p>${dollars(o.total / 100)} total · ${o.batch === "made-to-order" ? (o.end ? "Ship by " + esc(o.end) : "Ship within 2 months of payment") : "Dispatch " + esc(o.start) + " to " + esc(o.end)}<br>${esc(o.intent)} ${esc(o.refund)} ${esc(o.tracking)}</p>` : ""}
 ${o.quoteTerms ? `<p><b>Approved kit</b> · ${esc(o.quoteTerms)}<br>Shipping ${dollars(o.shipping / 100)} · Tax ${dollars(o.tax / 100)}</p>` : ""}
 ${o.taxReview && o.status === "received" ? "<strong>Florida · Verify the delivery address and enter sales tax in cents. Shipping is free.</strong>" : ""}
 ${o.direct ? "<strong>Direct checkout · No quote approval needed</strong>" : ""}
 ${o.session ? `<small>Checkout ${esc(o.session)}</small>` : ""}
 ${o.status === "refund_review" ? "<p>Hold fulfillment. Check the refund in Stripe before taking any further action.</p>" : ""}
 ${o.status === "disputed" ? '<p class="disputeHold"><strong>Hold fulfillment.</strong> Active Stripe dispute — review evidence and deadlines in Stripe Dashboard.</p>' : ""}
 ${o.reply ? `<p>${esc(o.reply)}</p>` : ""}
 ${
   order && !o.direct && o.street && ["received", "quoted"].includes(o.status)
     ? `<details><summary>Approve shipping and quote</summary>${submit(
         "quote",
         "Approve quote",
         (o.freeGround
           ? '<input type="hidden" name="shipping" value="0"><b>Standard shipping · Free</b>'
           : cents(
               "shipping",
               "Reviewed shipping in cents",
               o.shipping ?? o.suggested,
             )) +
           cents("tax", "Verified tax in cents", o.tax) +
           o.lines
             .filter(
               (l) =>
                 l.custom ||
                 (!Number(l.sku) && !data.settings.accessories[l.sku]),
             )
             .map((l) =>
               cents(
                 "custom-" + l.sku,
                 esc(l.name) + " unit cents for this quote",
                 l.price,
               ),
             )
             .join("") +
           input(
             "reply",
             "Confirmed kit, coverage and delivery terms",
             o.quoteTerms,
           ) +
           '<label class="consent"><input type="checkbox" name="reviewed" required>Kit, compatibility, rate, tax, dispatch and destination verified</label>',
       )}</details>`
     : ""
 }
 <details><summary>Customer update</summary>${submit("reply", "Post reply", input("reply", "Message"))}</details>
 ${o.status === "paid" ? `<details><summary>Dispatch or delay</summary>${submit("ship", "Mark shipped", input("tracking", "Carrier and tracking number"))}${submit("delay", "Request consent", input("respondBy", "Respond before (UTC)", "", "date") + input("proposed", "New dispatch deadline", "", "date"))}</details>` : ""}
 <details><summary>Order history</summary>${o.history.map(([t, h]) => `<p>${new Date(t).toLocaleString()} · ${esc(h)}</p>`).join("")}</details>
 <div class="actions">${["paid", "delay", "pending", "received", "quoted"].includes(o.status) ? action("cancel", ["paid", "delay"].includes(o.status) ? "Cancel and refund" : "Cancel request") : ""}${["pending", "refunding", "creating"].includes(o.status) ? action("sync", "Reconcile") : ""}</div></article>`;
  }
  async function showInsights(body) {
    body.textContent = "Loading activity…";
    try {
      const {
        counts,
        daily = [],
        orders,
        queue,
        last,
        accepted,
        since,
      } = await api("manage", { action: "insights" }, token);
      if (!body.isConnected || view !== "Activity") return;
      const num = (v) => Number(v || 0);
      const pct = (part, total) =>
        total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0;
      const line = (label, value) =>
        `<div class="line row"><span>${label}</span><b>${esc(value)}</b></div>`;
      const meter = (label, value, max, note = "") => {
        const w = max > 0 ? Math.min(100, Math.max(value > 0 ? 3 : 0, Math.round((value / max) * 100))) : 0;
        return `<div class="statBar"><div class="statBarTop"><span>${label}</span><b>${esc(value)}${note ? ` <small>· ${esc(note)}</small>` : ""}</b></div><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" rx="3" fill="#1d2724"/><rect width="${w}" height="6" rx="3" fill="#39f592"/></svg></div>`;
      };
      const views = num(counts.page_view);
      const mobile = num(counts.phone);
      const desktop = num(counts.desktop);
      const deviceTotal = mobile + desktop;
      const checkouts = num(counts.checkout_start);
      const healthy =
        !!last &&
        Date.now() - last.checked <= 900000 &&
        num(last.errors) === 0 &&
        num(queue.overdue) === 0 &&
        num(queue.blocked) === 0;
      const scheduled = !last
        ? "No scheduled run recorded"
        : (Date.now() - last.checked > 900000 ? "Overdue · " : "Last run · ") +
          new Date(last.checked).toLocaleString();
      const sources = [
        ["Direct / typed link", num(counts.direct)],
        ["Search engines", num(counts.search)],
        ["Social media", num(counts.social)],
        ["Tagged campaigns", num(counts.campaign)],
        ["Other websites", num(counts.referral)],
      ];
      const sourceTotal = sources.reduce((s, [, v]) => s + v, 0);
      const funnel = [
        ["Public page views", views],
        ["Product views", num(counts.product_view)],
        ["3D viewer opened", num(counts.model_open)],
        ["Demo started", num(counts.demo_start)],
        ["Demo completed", num(counts.demo_complete)],
        ["Calculator used", num(counts.calculator_used)],
        ["Added to cart", num(counts.add_to_cart)],
        ["Order forms opened", checkouts],
        ["Starter selected", num(counts.starter)],
        ["Standard selected", num(counts.standard)],
      ];
      const maxDaily = Math.max(1, ...daily.map((d) => num(d.hits)));
      const trendHtml = daily.length
        ? `<section class="panel trendCard"><div class="sectionHead"><div><div class="kicker">Last 14 days (UTC)</div><h3>Daily page views</h3></div><span class="pillMeta">${daily.reduce((s, d) => s + num(d.hits), 0)} total</span></div><div class="trendChart" role="list" aria-label="Daily page views">${daily
            .map((d) => {
              const dt = new Date(d.day * 86400000);
              const label =
                dt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                });
              const hits = num(d.hits);
              const h = hits > 0 ? Math.max(6, Math.round((hits / maxDaily) * 100)) : 0;
              return `<div class="trendCol" role="listitem" aria-label="${esc(label)}: ${hits} views"><span class="trendVal">${hits || ""}</span><div class="trendTrack"><svg viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="${100 - h}" width="16" height="${h}" rx="3" fill="${hits ? "#39f592" : "#1d2724"}"/></svg></div><span class="trendDay">${esc(dt.toLocaleDateString("en-US", { day: "numeric", timeZone: "UTC" }))}</span></div>`;
            })
            .join("")}</div></section>`
        : "";
      const mobileShare = pct(mobile, deviceTotal);
      const desktopShare = deviceTotal > 0 ? 100 - mobileShare : 0;
      body.innerHTML = `<div class="sectionHead dashHead"><div><div class="kicker">30 days · Since ${new Date(since).toISOString().slice(0, 10)} UTC</div><h2>Store activity</h2></div><span class="healthBadge ${healthy ? "isOk" : "isWarn"}">${healthy ? "System healthy" : "Check health"}</span></div>
        <div class="kpiGrid">
          <div class="panel kpiCard"><small>Page views</small><strong>${views.toLocaleString("en-US")}</strong><span>${deviceTotal ? `${mobileShare}% phone · ${desktopShare}% desktop` : "Waiting for traffic"}</span></div>
          <div class="panel kpiCard"><small>Hardware sales</small><strong>${dollars(orders.sales / 100)}</strong><span>${orders.paid} paid or shipped</span></div>
          <div class="panel kpiCard"><small>Order forms opened</small><strong>${checkouts.toLocaleString("en-US")}</strong><span>${views ? `${pct(checkouts, views)}% of views` : "0% of views"}</span></div>
          <div class="panel kpiCard"><small>Mail &amp; fulfillment</small><strong>${orders.pending} due</strong><span>${accepted} sent · ${queue.waiting} queued</span></div>
        </div>
        ${trendHtml}
        <div class="split analyticsGrid">
          <section class="panel"><h3>Where visitors come from</h3><p class="note">Directional counts (repeats included; skips browsers that block tracking).</p>${sources.map(([k, v]) => meter(k, v, sourceTotal, sourceTotal ? `${pct(v, sourceTotal)}%` : "")).join("")}
            <h3 class="subHead">Devices</h3><div class="deviceSplit" aria-label="Phone ${mobileShare}%, Desktop ${desktopShare}%"><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="10" rx="5" fill="#1d2724"/><rect width="${mobileShare}" height="10" rx="5" fill="#39f592"/><rect x="${mobileShare}" width="${desktopShare}" height="10" rx="5" fill="#3a8dff"/></svg><div class="deviceLegend"><span><i class="dotGreen"></i>Phone ${mobile} (${mobileShare}%)</span><span><i class="dotBlue"></i>Desktop ${desktop} (${desktopShare}%)</span></div></div>
          </section>
          <section class="panel"><h3>Customer engagement</h3><p class="note">Tracks how visitors move from browsing to opening checkout.</p>${funnel.map(([k, v]) => meter(k, v, Math.max(1, views, ...funnel.map(([, n]) => n)))).join("")}</section>
        </div>
        <div class="split analyticsGrid">
          <section class="panel"><h3>Requests and orders</h3><p class="note">Created in the last 30 days, counted once per record. Paid orders exclude refunds.</p>${line("Hardware sales before tax", dollars(orders.sales / 100)) + line("Tax collected", dollars(orders.tax / 100)) + line("Starter units sold", orders.starter) + line("Standard units sold", orders.standard) + line("Refunded orders", orders.refunded) + line("All requests", orders.requests) + line("Equipment quote requests", orders.quotes) + line("Currently paid or shipped", orders.paid)}</section>
          <section class="panel"><h3>Fulfillment &amp; system health</h3>${line("Awaiting dispatch", orders.pending) + line("Due within 7 days or overdue", orders.urgent) + line("Awaiting support reply", orders.support)}<p class="note">${esc(scheduled)}</p>${line("Last scheduled run errors", last?.errors ?? "—") + line("Mail accepted in 30 days", accepted) + line("Waiting now", queue.waiting) + line("Overdue by 15 minutes", queue.overdue) + line("Retries exhausted", queue.blocked)}<p class="note">Provider acceptance does not confirm inbox delivery. Check failed jobs, delayed messages and bounce reports before retrying.</p></section>
        </div>
        <section class="panel quickLinksCard"><h3>More live dashboards</h3><p class="note">Zero extra scripts on your site — open deeper stats in one click.</p><div class="quickLinks">
          <a class="btn ghost" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare Web Analytics →</a>
          <a class="btn ghost" href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Google Search Console →</a>
          <a class="btn ghost" href="https://www.bing.com/webmasters" target="_blank" rel="noopener noreferrer">Bing Webmaster Tools →</a>
          <a class="btn ghost" href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">Stripe Dashboard →</a>
          <a class="btn ghost" href="https://resend.com/emails" target="_blank" rel="noopener noreferrer">Resend Emails →</a>
        </div></section>`;
    } catch {
      body.textContent = "Activity unavailable. Refresh to try again.";
    }
  }
  function draw() {
    const c = data.settings;
    dash.innerHTML = `<div class="panel"><div class="line"><b>${data.staging ? "Staging" : "Production"} · Payments ${c.mode}</b>${action("pause", "Pause payments")}</div><p>Queued messages ${data.outbox.waiting} · Exhausted retries ${data.outbox.exhausted || 0}</p>${deliveries()}<div class="actions">${action("list", "Refresh") + action("sweep", "Reconcile & retry")}<button id="export" class="plain">Export loaded orders</button><button class="plain" id="out">Sign out</button></div><details><summary>Payment mode</summary>${submit("mode", "Apply mode", '<label>Server authorization required<select name="mode">' + ["closed", "test", "controlled", "open"].map((m) => `<option${c.mode === m ? " selected" : ""}>${m}</option>`).join("") + "</select></label>")}</details></div><div class=\"tabs adminRow\">${["Requests", "Activity", "Batches", "Customers"].map((t) => `<button data-tab="${t}" aria-pressed="${view === t}">${t}</button>`).join("")}</div><div id=\"adminBody\"></div>`;
    const body = $("#adminBody");
    if (view === "Activity") showInsights(body);
    else if (view === "Batches") body.innerHTML = batches(c);
    else if (view === "Customers") {
      const group = Object.groupBy(orders, (o) => o.email);
      body.innerHTML = Object.entries(group)
        .map(
          ([mail, rows]) =>
            `<div class="row">${esc(mail)} · ${esc(rows[0].name)} · ${rows.length} requests</div>`,
        )
        .join("");
    } else {
      body.innerHTML =
        '<label>Filter by name, status, type or order<input id="search" type="search"></label><div id="results"></div>';
      const filter = () =>
        ($("#results").innerHTML =
          orders
            .filter((o) =>
              [o.name, o.email, o.kind, o.status, o.id]
                .join(" ")
                .toLowerCase()
                .includes($("#search").value.toLowerCase()),
            )
            .map(record)
            .join("") || "<p>No matching requests.</p>");
      $("#search").oninput = filter;
      filter();
    }
    if (data.cursor && !["Batches", "Activity"].includes(view))
      body.insertAdjacentHTML(
        "beforeend",
        action("more", "Load older records"),
      );
    $("#out").onclick = () => location.reload();
    $("#export").onclick = () => {
      const keys = [
        "id",
        "created",
        "kind",
        "status",
        "batch",
        "plan",
        "commission",
        "shipping",
        "tax",
        "total",
        "intent",
        "refund",
      ];
      const lines = [
        keys.join(","),
        ...orders.map((o) =>
          keys
            .map((k) =>
              JSON.stringify(
                String(
                  (k === "plan" || k === "commission"
                    ? o.lines.find((l) => l.sku === "8")?.[k]
                    : o[k]) ?? "",
                ),
              ),
            )
            .join(","),
        ),
      ];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([lines.join("\r\n")], { type: "text/csv" }),
      );
      a.download = "nevared-orders-cents.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
  }
  dash.oninput = (e) => {
    if (e.target.matches("[data-cents]")) {
      const out = e.target.parentElement.querySelector("[data-cents-preview]");
      const n = e.target.valueAsNumber;
      if (out)
        out.textContent =
          Number.isFinite(n) && n >= 0 ? "= " + dollars(n / 100) : "";
    }
  };
  dash.onchange = (e) => {
    if (e.target.id === "month" && e.target.value)
      $("#adminBody").innerHTML = batches(data.settings);
  };
  const rev = (el) => {
    const id = el.closest("[data-id]")?.dataset.id;
    return {
      id,
      version: id
        ? orders.find((o) => o.id === id).version
        : data.settings.version,
    };
  };
  dash.onclick = (e) => {
    const el = e.target;
    if (el.dataset.tab) {
      view = el.dataset.tab;
      draw();
      return;
    }
    const action = el.dataset.action;
    if (!action) return;
    if (action === "retryMail") {
      if (
        confirm(
          "Have you confirmed with the provider that this message was never delivered?",
        )
      )
        send({ action, mailId: el.dataset.mail, verified: true });
      return;
    }
    if (action === "more") return send({ action: "list", cursor: data.cursor });
    if (
      action === "cancel" &&
      !confirm("Cancel this request and refund any confirmed payment?")
    )
      return;
    send({ action, ...rev(el) });
  };
  dash.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target,
      action = f.dataset.submit,
      body = { action, ...rev(f), capacity: {}, custom: {} };
    for (const [k, v] of new FormData(f)) {
      if (k.startsWith("qty-")) body.capacity[k.slice(4)] = +v;
      else if (k.startsWith("custom-")) body.custom[k.slice(7)] = +v;
      else
        body[k] = ["shipping", "tax", "cents"].includes(k)
          ? +v
          : ["reviewed", "enabled"].includes(k)
            ? true
            : v;
    }
    if (action === "madeToOrder") {
      if (
        !confirm(
          "Change made-to-order availability? Unpaid made-to-order quotes will require review.",
        )
      )
        return;
      body.enabled = !data.settings.batches["made-to-order"]?.enabled;
    }
    if (action === "batch") body.month = $("#month").value;
    if (
      ["quote", "mode", "ship", "delay"].includes(action) &&
      !confirm("Confirm this " + action + " update?")
    )
      return;
    send(body);
  };
}
