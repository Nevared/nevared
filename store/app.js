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
  const cartPhoto = (id) =>
    +id >= 32
      ? `<span class="cartPic"><img src="/studio/${id}-0-tn.webp" alt=""><svg class="applied" aria-hidden="true"><image width="100%" height="100%" href="/studio/${id}-0.svg"/></svg></span>`
      : `<img class="cartBank" src="/studio/${id}-main-148.webp" alt="">`;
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
          return `<div class="cartRow">${pic ? cartPhoto(pic) : '<span class="emptyPic"></span>'}<div>${names[id]}${!price || +id > 8 ? " · Quote" : ""}<button data-remove="${id}">Remove</button></div><input type="number" aria-label="${names[id]} quantity" min="1" max="999" value="${q}" data-qty="${id}"><b>${price ? dollars(q * price) : "By quote"}</b></div>`;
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
  const buttons = all(".thumbs button");
  const dialog = $(".lightbox");
  const photo = $(".photo");
  let cur = 0,
    x = 0,
    y = 0;
  function frame(src) {
    const el = buttons[cur].firstElementChild.cloneNode(true);
    const img = el.querySelector("img");
    img.loading = "eager";
    img.src = src;
    return el;
  }
  function select(index) {
    cur = (index + buttons.length) % buttons.length;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === cur));
    photo.parentNode.dispatchEvent(
      new CustomEvent("galleryview", { detail: cur }),
    );
    const next = frame(buttons[cur].dataset.photo);
    photo.firstElementChild.replaceWith(next);
    next.classList.add("flash");
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)));
  photo.onclick = () => {
    const area = dialog.querySelector("div");
    area.replaceChildren(frame(buttons[cur].dataset.zoom));
    dialog.showModal();
    area.scrollTo(
      (area.scrollWidth - area.clientWidth) / 2,
      (area.scrollHeight - area.clientHeight) / 2,
    );
  };
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclose = () => {
    dialog.querySelector("div").replaceChildren();
    photo.focus({ preventScroll: true });
  };
  $(".gallery").onkeydown = (e) => {
    if (
      e.defaultPrevented ||
      dialog.open ||
      !["ArrowRight", "ArrowLeft"].includes(e.key)
    )
      return;
    e.preventDefault();
    select(cur + (e.key === "ArrowRight" ? 1 : -1));
    if (e.target.closest(".thumbs"))
      buttons[cur].focus({ preventScroll: true });
  };
  photo.ontouchstart = (e) => {
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  };
  photo.ontouchend = (e) => {
    const dx = x - e.changedTouches[0].clientX;
    const dy = y - e.changedTouches[0].clientY;
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      e.preventDefault();
      select(cur + Math.sign(dx));
    }
  };
}
// Input is attached to the still. Capture the very first gesture even on a cold connection.
const stage = $("[data-model]");
if (stage) {
  const surface = $(".spinSurface"),
    photo = $(".photo"),
    status = $(".spinStatus");
  const held = new Map();
  let unavailable = false;
  let viewer,
    pending,
    moved = false,
    warm,
    delayed;
  const id = stage.dataset.model,
    bank = id === "bank";
  function setActive(active) {
    if (unavailable) active = false;
    stage.toggleAttribute("data-inline", active);
    if (photo) photo.inert = active;
    if (!active) {
      held.clear();
      clearTimeout(warm);
      warm = 0;
      viewer?.suspend();
    } else viewer?.resume();
  }
  setActive(true);
  stage.addEventListener("galleryview", (e) => setActive(e.detail === 0));
  function load() {
    if (pending) return pending;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    surface.append(canvas);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/viewer.css";
    document.head.append(link);
    const module = import("./viewer.js");
    const gl =
      window.DecompressionStream &&
      window.createImageBitmap &&
      !(navigator.deviceMemory <= 1) &&
      canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12500);
    const data = gl
      ? fetch("/studio/nevared-" + id + ".glb.gz", {
          signal: controller.signal,
        }).catch(() => null)
      : null;
    pending = module
      .then((m) => m.mount(stage, canvas, gl, data, controller))
      .then((api) => (viewer = api))
      .catch(() => {
        unavailable = true;
        controller.abort();
        if (gl && !gl.isContextLost())
          gl.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
        stage.removeAttribute("data-busy");
        stage.removeAttribute("data-inline");
        if (photo) photo.inert = false;
        notice(
          "The interactive view is unavailable. You can still view the photos.",
        );
      })
      .finally(() => clearTimeout(timeout));
    return pending;
  }
  let used = false;
  function send(action, ...args) {
    if (!stage.hasAttribute("data-inline")) return;
    if (!used) {
      used = true;
      stat("model_open", id);
    }
    if (viewer) return viewer.act(action, ...args);
    if (!stage.hasAttribute("data-busy")) {
      stage.setAttribute("data-busy", "");
      delayed = setTimeout(() => {
        status.textContent = "Loading…";
      }, 180);
    }
    load().then((api) => {
      clearTimeout(delayed);
      if (stage.hasAttribute("data-busy")) {
        stage.removeAttribute("data-busy");
        if (status.textContent === "Loading…") status.textContent = "";
      }
      if (api && stage.hasAttribute("data-inline")) api.act(action, ...args);
    });
  }
  for (const [selector, action] of [
    [".flipBank", "tap"],
    [".spinOnce", "spin"],
    [".layers", "layers"],
    [".spinZoom", "zoom"],
    [".spinReset", "reset"],
  ]) {
    const b = $(selector);
    if (b) b.onclick = () => send(action);
  }
  surface.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const keys = {
      ArrowLeft: ["drag", -15, 0],
      ArrowRight: ["drag", 15, 0],
      ArrowUp: ["drag", 0, 10],
      ArrowDown: ["drag", 0, -10],
      Home: ["reset"],
      Escape: ["reset"],
      "+": ["zoom", 1.18],
      "=": ["zoom", 1.18],
      "-": ["zoom", 1 / 1.18],
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      send(...keys[e.key]);
    }
  };
  surface.onpointerdown = (e) => {
    if (e.button !== 0 || held.size >= 2) return;
    if (!held.size) moved = false;
    else moved = true;
    surface.setPointerCapture(e.pointerId);
    held.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.pointerType === "mouse") load();
  };
  const gap = () => {
    const [[a, b], [c, d]] = [...held.values()];
    return Math.max(2, Math.hypot(a - c, b - d));
  };
  surface.onpointermove = (e) => {
    if (!held.has(e.pointerId)) {
      if (viewer) viewer.hover?.(e.clientX, e.clientY);
      else if (
        !pending &&
        !warm &&
        e.pointerType === "mouse" &&
        (e.movementX || e.movementY) &&
        !navigator.connection?.saveData
      )
        warm = setTimeout(load, 140);
      return;
    }
    const [x, y] = held.get(e.pointerId),
      dx = e.clientX - x,
      dy = e.clientY - y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved && e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx))
      return;
    moved = true;
    const last = held.size === 2 ? gap() : 0;
    held.set(e.pointerId, [e.clientX, e.clientY]);
    if (last) send("zoom", gap() / last);
    else
      send(
        "drag",
        (dx * 240) / surface.clientWidth,
        (dy * 120) / surface.clientHeight,
      );
  };
  surface.onpointerleave = () => {
    clearTimeout(warm);
    warm = 0;
    surface.removeAttribute("data-hit");
  };
  surface.onpointerup = surface.onlostpointercapture = (e) =>
    held.delete(e.pointerId);
  surface.onpointercancel = (e) => {
    moved = true;
    held.delete(e.pointerId);
  };
  surface.onclick = (e) => {
    if (moved && e.detail) return;
    if (!e.detail || bank) send("tap");
    else send("tap", e.clientX, e.clientY);
  };
}
if ($(".walkthrough")) {
  const player = $(".film video"),
    play = $(".playFilm"),
    poster = $(".film img"),
    steps = all("[data-chapter]");
  const names = ["rent", "charge", "return"];
  const descriptions = [
    "NevaRed 8 releasing a power bank from the lower right dock",
    "A phone charging from a power bank through its integrated cable",
    "The bank back in the station and the screen confirming the return",
  ];
  let active = 0,
    start = 0;
  const select = (i) => {
    active = i;
    steps.forEach((s, j) => s.setAttribute("aria-pressed", i === j));
  };
  const show = (i) => {
    poster.src = "/studio/preview-" + names[i] + ".webp";
    poster.alt = descriptions[i];
    poster.hidden = false;
    player.hidden = true;
    start = i * 3;
    select(i);
  };
  const state = () => {
    const running = !player.paused;
    play.classList.toggle("playing", running);
    play.querySelector("span").textContent = running
      ? "Pause"
      : player.ended
        ? "Replay"
        : player.hidden
          ? "Play demo"
          : "Resume";
    play
      .querySelector("path")
      .setAttribute(
        "d",
        running ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3v18l15-9z",
      );
  };
  steps.forEach(
    (s, i) =>
      (s.onclick = () => {
        if (player.paused || player.readyState < 1) {
          player.pause();
          show(i);
          state();
        } else {
          player.currentTime = i * 3;
          select(i);
        }
      }),
  );
  const stop = () => player.pause();
  player.onplay = state;
  player.onpause = state;
  player.onplaying = () => {
    player.hidden = false;
    poster.hidden = true;
    state();
  };
  player.ontimeupdate = () => {
    if (player.hidden) return;
    const chapter = Math.min(2, Math.floor(player.currentTime / 3));
    if (active !== chapter) select(chapter);
  };
  player.onended = () => {
    state();
    stat("demo_complete", "8");
  };
  const fallback = () => {
    stop();
    show(active);
    play.hidden = true;
    $(".filmTime").hidden = true;
    notice("Select a step to see the demonstration in stills.");
  };
  player.onerror = fallback;
  if (player.canPlayType("video/mp4")) play.hidden = false;
  play.onclick = async () => {
    if (!player.paused) return stop();
    if (!player.hasAttribute("src")) {
      const network = navigator.connection;
      const light =
        network?.saveData || /^(slow-)?2g$/.test(network?.effectiveType);
      const pixels =
        player.parentElement.clientWidth * (window.devicePixelRatio || 1);
      const width = light || pixels <= 600 ? 600 : pixels <= 900 ? 900 : 1320;
      player.src = "/studio/rental-" + width + ".mp4";
      stat("demo_start", "8");
    }
    if (player.hidden || player.ended)
      player.currentTime = player.hidden ? start : 0;
    try {
      await player.play();
    } catch (error) {
      if (error.name !== "AbortError" && !play.hidden) fallback();
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }).observe($(".film"));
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

for (const b of all("#login button,#track button")) b.disabled = false;
document.body.dataset.ready = "true";
