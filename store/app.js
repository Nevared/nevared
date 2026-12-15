import prices from "./prices.js";
import { estimate, dollars, extras } from "./catalog.js";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const escape = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => "&#" + ch.charCodeAt(0) + ";");
const names = { ...extras },
  units = {};
for (const p of prices.stations) {
  names[p.slots] = "NevaRed " + p.slots;
  units[p.slots] = p.preorder;
}
const stat = (type, sku) => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  window.dispatchEvent(
    new CustomEvent("nevared:event", {
      detail: {
        type,
        ...(Object.hasOwn(names, sku) ? { sku: String(sku) } : {}),
      },
    }),
  );
};
async function api(path, data = {}, secret = "") {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: "Bearer " + secret } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await r
    .json()
    .catch(() => ({ error: "Service unavailable. Please try again." }));
  if (!r.ok || result.error) throw Error(result.error || "Please try again.");
  return result;
}
const menu = $("#menu"),
  nav = $("nav");
function toggle(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  menu.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
}
menu.onclick = () => toggle(!nav.classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});
let timer;
function notice(text, cart = false) {
  clearTimeout(timer);
  $("#toast").innerHTML =
    escape(text) + (cart ? '<a href="/cart/">View cart →</a>' : "");
  timer = setTimeout(() => $("#toast").replaceChildren(), 4500);
}
const valid = (id, q) =>
  Object.hasOwn(names, id) && Number.isInteger(q) && q >= 1 && q <= 999;
let cart = {};
try {
  cart = Object.fromEntries(
    Object.entries(
      JSON.parse(localStorage.getItem("nevared.cart") || "{}"),
    ).filter(([k, v]) => valid(k, v)),
  );
} catch {}
function save() {
  try {
    localStorage.setItem("nevared.cart", JSON.stringify(cart));
  } catch {
    notice("Enable browser storage to keep your cart.");
  }
  $("#basket").textContent = Object.values(cart).reduce((a, b) => a + b, 0);
}
function add(id, q, go = false) {
  if (!valid(id, (cart[id] || 0) + q))
    return notice("Use 1 to 999 per item. Contact us for larger orders.");
  cart[id] = (cart[id] || 0) + q;
  save();
  stat("add_to_cart", id);
  if (go) {
    location.assign("/cart/");
    return;
  }
  $(".cartlink").classList.add("bump");
  setTimeout(() => $(".cartlink").classList.remove("bump"), 250);
  notice(names[id] + " added", true);
}
save();
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
for (const form of all(".add")) {
  const id = form.dataset.id;
  if ($(".product")) stat("product_view", id);
  form.onsubmit = (e) => {
    e.preventDefault();
    add(id, Number(form.elements.qty.value), Number(id) > 8);
  };
}
async function share(url) {
  try {
    await navigator.clipboard.writeText(url);
    notice("Link copied.");
  } catch {
    window.prompt("Copy this link", url);
  }
}
if ($("#cart")) {
  const shared = params.get("items");
  if (shared) {
    const items = Object.fromEntries(
      shared
        .split(",")
        .map((pair) => {
          const [id, n] = pair.split("-");
          return [id, Number(n)];
        })
        .filter(([id, q]) => valid(id, q)),
    );
    if (Object.keys(items).length) {
      const el = document.createElement("button");
      el.className = "btn";
      el.textContent = "Load shared selection · Replace cart";
      el.onclick = () => {
        cart = items;
        save();
        el.remove();
        history.replaceState(null, "", "/cart/");
        draw();
      };
      $("#cart").before(el);
    }
  }
  if ($("#share"))
    $("#share").onclick = () =>
      share(
        location.origin +
          "/cart/?items=" +
          Object.entries(cart)
            .map((a) => a.join("-"))
            .join(","),
      );
  function draw() {
    let sum = 0,
      rows = Object.entries(cart)
        .map(([id, q]) => {
          const price = units[id],
            pic = price
              ? id
              : ["bank", "five", "ten"].includes(id)
                ? "bank"
                : null;
          sum += (price || 0) * q;
          return `<div class="cartRow">${pic ? `<img src="/media/${pic}-card.webp" alt="">` : '<span class="emptyPic"></span>'}<div>${names[id]}${!price || +id > 8 ? " · Quote" : ""}<button data-remove="${id}">Remove</button></div><input type="number" aria-label="${names[id]} quantity" min="1" max="999" value="${q}" data-qty="${id}"><b>${price ? dollars(q * price) : "By quote"}</b></div>`;
        })
        .join("");
    $("#cart").innerHTML = rows
      ? rows +
        `<div class="line sum"><b>Listed hardware estimate</b><b>${sum ? dollars(sum) : "By quote"}</b></div><p class="note">Excludes unpriced items, shipping and tax. Final configuration and charges require review.</p>`
      : '<p>Your cart is empty. <a href="/stations/">Shop stations</a></p>';
    for (const e of all("#cartActions,#order")) e.hidden = !rows;
    for (const e of all("[data-remove]"))
      e.onclick = () => {
        delete cart[e.dataset.remove];
        save();
        draw();
      };
    for (const e of all("[data-qty]"))
      e.onchange = () => {
        if (valid(e.dataset.qty, +e.value)) cart[e.dataset.qty] = +e.value;
        else notice("Use a whole quantity from 1 to 999.");
        save();
        draw();
      };
  }
  draw();
}
if ($("#plan")) {
  const f = $("#plan"),
    m = f.elements.model,
    q = f.elements.units;
  if (
    Object.hasOwn(units, params.get("slots")) ||
    params.get("slots") === "custom"
  )
    m.value = params.get("slots");
  if (valid(m.value, +params.get("qty"))) q.value = params.get("qty");
  f.oninput = () =>
    ($("#total").textContent = !q.checkValidity()
      ? "Check quantity"
      : units[m.value]
        ? dollars(units[m.value] * q.value)
        : "Quote required");
  f.oninput();
  f.onsubmit = (e) => {
    e.preventDefault();
    add(m.value, +q.value, true);
  };
  $("#copy").onclick = () => {
    if (f.reportValidity())
      share(
        location.origin + "/preorder/?slots=" + m.value + "&qty=" + q.value,
      );
  };
}
if ($(".gallery")) {
  const buttons = all(".thumbs button"),
    dialog = $("dialog"),
    photo = $(".photo img");
  let cur = 0,
    x = 0;
  function select(index) {
    cur = (index + buttons.length) % buttons.length;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === cur));
    for (const el of [photo, $("dialog img")]) {
      el.src = buttons[cur].firstChild.src;
      el.alt = buttons[cur].firstChild.alt;
    }
    photo.classList.remove("flash");
    void photo.offsetWidth;
    photo.classList.add("flash");
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)));
  $(".photo").onclick = () => {
    dialog.showModal();
    const area = $("dialog div");
    area.scrollTo(
      (area.scrollWidth - area.clientWidth) / 2,
      (area.scrollHeight - area.clientHeight) / 2,
    );
  };
  $("dialog button").onclick = () => dialog.close();
  $(".gallery").onkeydown = (e) => {
    if (!dialog.open && ["ArrowRight", "ArrowLeft"].includes(e.key))
      select(cur + (e.key === "ArrowRight" ? 1 : -1));
  };
  $(".photo").ontouchstart = (e) => (x = e.touches[0].clientX);
  $(".photo").ontouchend = (e) => {
    const d = x - e.changedTouches[0].clientX;
    if (Math.abs(d) > 38) {
      e.preventDefault();
      select(cur + Math.sign(d));
    }
  };
}
function paired(section, update) {
  section.oninput = ({ target: t }) => {
    const name = t.dataset.pair || t.name;
    if (t.dataset.pair)
      section.querySelector('[name="' + name + '"]').value = t.value;
    else {
      const other = section.querySelector('[data-pair="' + name + '"]');
      if (other) other.value = t.value;
    }
    update();
  };
  update();
}
if ($("#estimate")) {
  const f = $("#estimate");
  f.onsubmit = (e) => e.preventDefault();
  f.addEventListener("input", () => stat("calculator_used"), { once: true });
  paired(f, () => {
    let ok = f.checkValidity();
    $("#choose").disabled = !ok;
    const inputs = Object.fromEntries(
      [...new FormData(f)].map(([k, v]) => [k, Number(v)]),
    );
    const r = estimate(prices, inputs);
    $("#monthly").textContent = ok ? dollars(r.net) : "Check inputs";
    for (const [k, v] of Object.entries(r))
      if ($("#n-" + k))
        $("#n-" + k).textContent = !ok
          ? "—"
          : k === "payback"
            ? v === null
              ? "No payback"
              : v.toFixed(1) + " mo"
            : dollars(Math.round(v * 100) / 100);
    $("#choose").innerHTML =
      inputs.model > 8 ? "Request a quote →" : "Add to cart →";
    $("#choose").onclick = () => add(String(inputs.model), inputs.count, true);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("#monthly").animate([{ opacity: 0.67 }, { opacity: 1 }], {
        duration: 180,
      });
  });
}
if ($("#sample-rate"))
  paired($("#sample-rate"), () => {
    const n = $("[name=hour]"),
      v = n.valueAsNumber;
    $("#sample-display").textContent = n.checkValidity()
      ? "$" + v.toFixed(2) + " / hour"
      : "Check rate";
    $("#sample-total").textContent = n.checkValidity()
      ? "$" + (v * 2).toFixed(2)
      : "—";
  });
if ($("#demoBody"))
  await import("./demo.js").then((m) => m.start({ $, all, dollars }));
const common = {
  $,
  all,
  dollars,
  escape,
  api,
  stat,
  names,
  notice,
  cart,
  save,
};
if ($("#order,#message,#track"))
  await import("./orders.js").then((m) => m.start(common));
if ($("#login")) await import("./manage.js").then((m) => m.start(common));

for(const b of all("#login button,#track button"))b.disabled=false;
document.body.dataset.ready="true";
