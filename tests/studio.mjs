// Local interaction checks. Use an isolated in-memory preview, including for offline cases.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { preview } from "../tools/serve.mjs";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const local = preview().listen(0, "127.0.0.1");
await once(local, "listening");
const root = "http://127.0.0.1:" + local.address().port;
const safariEngine = process.argv.includes("--webkit");
const browser = await (safariEngine
  ? webkit.launch()
  : chromium.launch({ channel: "chrome" }));
const axe = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const path = (id) =>
  id === "bank" ? "/accessories/power-bank/" : "/stations/" + id + "/";
const errors = [];
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function page(
  width,
  reduced = false,
  offline = false,
  density = width < 600 ? 3 : 2,
) {
  const mobile = width < 600;
  const p = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 940 },
    reducedMotion: reduced ? "reduce" : "no-preference",
    hasTouch: mobile,
    deviceScaleFactor: density,
    isMobile: mobile,
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname]);
  });
  await p.addInitScript(
    ({ offline }) => {
      window.studioChecks = { frames: 0, security: [], lost: 0 };
      document.addEventListener("securitypolicyviolation", (e) => {
        studioChecks.security.push([e.effectiveDirective, e.blockedURI]);
      });
      const get = HTMLCanvasElement.prototype.getContext;
      const tracked = new WeakSet();
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === "webgl2" && offline) return null;
        const gl = get.call(this, type, ...args);
        if (type === "webgl2" && gl && !tracked.has(gl)) {
          tracked.add(gl);
          const clear = gl.clear.bind(gl);
          gl.clear = (...args) => {
            studioChecks.frames++;
            clear(...args);
          };
        }
        return gl;
      };
    },
    { offline },
  );
  return p;
}
async function visit(p, route) {
  await p.goto(root + route);
  await p.locator("body[data-ready]").waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.deepEqual(
    await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => /\.glb|\.mp4|\/viewer\./.test(r.name))
        .map((r) => r.name),
    ),
    [],
    route + " eagerly loaded 3D or video",
  );
  assert.equal(
    await p.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
  );
}
async function secure(p) {
  assert.deepEqual(
    await p.evaluate(() => studioChecks.security),
    [],
    "Check the content security policy",
  );
}
async function idle(p) {
  await pause(260);
  const t = await p.evaluate(() => studioChecks.frames);
  await pause(270);
  assert.equal(
    await p.evaluate(() => studioChecks.frames),
    t,
    "Unnecessary redraws while idle",
  );
  return t;
}
async function assertInline(p) {
  const surface = p.locator(".spinSurface");
  assert.equal(await surface.isVisible(), true);
  assert.equal(
    await p.locator("dialog[open], .openModel, .explorer, .release").count(),
    0,
  );
  assert.doesNotMatch(
    await p.locator("[data-model]").innerText(),
    /View in 3D|Release battery|Return battery/i,
  );
  return surface;
}
// A full-width canvas can still blur if the drawing buffer undersamples it.
async function checkResolution(p) {
  const result = await p.locator(".spinSurface canvas").evaluate((c) => {
    const { width, height } = c.getBoundingClientRect();
    const gl = c.getContext("webgl2");
    const x = gl.drawingBufferWidth,
      y = gl.drawingBufferHeight;
    const compact =
      navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 4;
    const budget = compact ? 1250000 : 2350000;
    const floor = Math.min(
      devicePixelRatio,
      Math.sqrt(budget / (width * height)),
    );
    return {
      native: x + 1 >= width * floor && y + 1 >= height * floor,
      bounded: x * y <= budget + x + y,
      ratio: Math.abs(x / y / (width / height) - 1),
    };
  });
  assert(result.native, "Interactive product is below the screen resolution");
  assert(result.bounded, "Interactive product exceeded the pixel budget");
  assert(result.ratio < 0.005, "Interactive product was stretched");
}

async function checkModel(p, id, reduced = false) {
  await visit(p, path(id));
  const surface = await assertInline(p),
    stage = p.locator("[data-model]");
  const box = await stage.boundingBox();
  await surface.click();
  await p.waitForSelector("[data-inline][data-rendered] canvas");
  await checkResolution(p);
  assert.equal(await surface.getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator("dialog[open]").count(), 0);
  assert.equal((await stage.boundingBox()).height, box.height);
  assert.deepEqual(
    await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes(".glb"))
        .map((r) => new URL(r.name).pathname),
    ),
    ["/studio/nevared-" + id + ".glb.gz"],
  );
  if (!reduced) await pause(1170);
  const frameCount = await idle(p);
  if (!reduced) assert(frameCount > 3);
  await surface.click();
  assert.equal(await surface.getAttribute("aria-pressed"), "false");
  if (!reduced) await pause(880);
  else assert.equal(await idle(p), frameCount + 1);
  const before = await p.evaluate(() => studioChecks.frames);
  await surface.focus();
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("+");
  await p.waitForFunction((n) => studioChecks.frames > n, before);
  assert.equal(
    await p.locator(".spinZoom").getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await p.locator(".thumbs button").first().getAttribute("aria-pressed"),
    "true",
  );
  await p.locator(".spinZoom").click();
  const bounds = await surface.boundingBox();
  assert(bounds.width > 240 && bounds.height > 180);
  const x = bounds.x + bounds.width * 0.45,
    y = bounds.y + bounds.height * 0.46;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 75, y - 12, { steps: 5 });
  await p.mouse.up();
  assert.equal(
    await surface.getAttribute("aria-pressed"),
    "false",
    "drag also activated the battery",
  );
  if (id !== "bank") {
    await p.locator(".layers").click();
    assert.equal(
      await p.locator(".layers").getAttribute("aria-pressed"),
      "true",
    );
  }
  await p.locator(".spinReset").click();
  await p.locator(".spinOnce").click();
  assert.equal(
    await p.locator(".spinOnce").getAttribute("aria-pressed"),
    String(!reduced),
  );
  if (!reduced) {
    await pause(170);
    await p.locator(".spinOnce").click();
  }
  await idle(p);
  if (id === 8 && !reduced) {
    await secure(p);
    await p.evaluate(axe);
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document.querySelector(".productStage"), {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          },
        })
      ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
    assert.deepEqual(issues, []);
  }
  await p.locator(".thumbs button").last().click();
  assert.equal(await surface.isVisible(), false);
  await p.locator(".photo").click();
  await p.locator(".lightbox[open] button").click();
  await p.locator(".thumbs button").first().click();
  await assertInline(p);
  await secure(p);
  console.log(
    id,
    reduced ? "reduced motion" : "animated",
    "inline tap, return, drag, zoom, keyboard, idle and gallery passed",
  );
}
async function home(p) {
  await visit(p, "/");
  const surface = await assertInline(p),
    stage = p.locator(".showcase");
  const bounds = await surface.boundingBox();
  // Independent screen-space landmarks measured on the initial eight-slot hero.
  const coordinates = [
    [0.282, 0.794],
    [0.455, 0.843],
    [0.283, 0.846],
    [0.417, 0.921],
    [0.279, 0.654],
    [0.454, 0.699],
    [0.28, 0.707],
    [0.455, 0.753],
  ];
  for (const [index, [x, y]] of coordinates.entries()) {
    if (index > 0) {
      await p.reload();
      await p.waitForSelector("body[data-ready]");
    }
    await surface.tap({
      position: { x: x * bounds.width, y: y * bounds.height },
    });
    await p.waitForSelector("[data-rendered] canvas");
    if (index === 0) await checkResolution(p);
    assert.equal(
      await stage.getAttribute("data-bay"),
      String(index + 1),
      "Select the exact battery on the first tap",
    );
    await surface.tap();
    assert.equal(await surface.getAttribute("aria-pressed"), "false");
    await assertInline(p);
  }
  await surface.focus();
  await p.keyboard.press("Enter");
  assert.equal(await surface.getAttribute("aria-pressed"), "true");
  await p.keyboard.press("Space");
  assert.equal(await surface.getAttribute("aria-pressed"), "false");
  await secure(p);
  console.log(
    "All eight homepage battery positions, return tap and keyboard activation passed",
  );
}
async function coldDrag(p) {
  await visit(p, "/");
  const surface = await assertInline(p);
  const r = await surface.boundingBox(),
    x = r.x + r.width * 0.43,
    y = r.y + r.height * 0.46;
  await p.route("**/*.glb.gz", async (route) => {
    await pause(325);
    await route.continue();
  });
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 120, y - 10, { steps: 5 });
  await p.mouse.up();
  await p.waitForSelector("[data-rendered] canvas");
  assert.equal(await surface.getAttribute("aria-pressed"), "false");
  assert.equal(await p.locator(".spinReset").isVisible(), true);
  await p.unroute("**/*.glb.gz");
  await p.locator(".spinOnce").click();
  await p.evaluate(() =>
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  await idle(p);
  await secure(p);
  console.log(
    "First drag through delayed download and offscreen suspension passed",
  );
}
async function video(p, w) {
  await visit(p, "/");
  const film = p.locator(".film");
  await film.scrollIntoViewIfNeeded();
  const play = p.locator(".playFilm"),
    player = p.locator("video");
  await p.locator('[data-chapter="1"]').click();
  assert.equal(
    await p.locator(".film img").getAttribute("src"),
    "/studio/preview-charge.webp",
  );
  assert.equal(await player.evaluate((v) => !!v.currentSrc), false);
  await play.click();
  await p.waitForFunction(() => {
    const v = document.querySelector("video");
    return v.currentTime > 8.04 && !v.paused && !v.hidden;
  });
  assert.deepEqual(await player.evaluate((v) => [v.videoWidth, v.duration]), [
    w,
    18,
  ]);
  await play.click();
  assert(await player.evaluate((v) => v.paused));
  await p.locator('[data-chapter="2"]').click();
  await play.click();
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 12.04,
  );
  const compare = p.locator(".filmCompare");
  await player.evaluate((v) => {
    v.pause();
    v.currentTime = 15.4;
  });
  await p.waitForFunction(() => !document.querySelector("video").seeking);
  assert(await compare.isHidden());
  await player.evaluate((v) => {
    v.currentTime = 16.2;
  });
  await compare.waitFor({ state: "visible" });
  await player.evaluate((v) => {
    v.currentTime = 17.8;
  });
  await play.click();
  await p.waitForFunction(() => document.querySelector("video").ended);
  assert.equal(await play.textContent(), "Replay");
  await play.click();
  await p.waitForFunction(() => {
    const v = document.querySelector("video");
    return !v.paused && v.currentTime < 2;
  });
  assert(await compare.isHidden());
  assert.equal(
    await p.locator('[data-chapter="0"]').getAttribute("aria-pressed"),
    "true",
  );
  // Tall viewports can still show the edge of the film above the fold.
  await p.evaluate(() =>
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  assert(await film.evaluate((el) => el.getBoundingClientRect().bottom < 0));
  await p.waitForFunction(() => document.querySelector("video").paused);
  await secure(p);
  console.log(
    w,
    "on-demand video, chapters, receipt, replay and offscreen pause passed",
  );
}
try {
  const wide = await page(1440),
    slim = await page(390, true);
  for (const id of [8, 12, 16, 24, "bank"])
    await checkModel(
      id === 8 || id === "bank" ? wide : slim,
      id,
      id !== 8 && id !== "bank",
    );
  await checkModel(slim, 8, true);
  await home(slim);
  await coldDrag(wide);
  await video(wide, 1320);
  await video(slim, 1320);
  const standard = await page(1440, true, false, 1);
  await video(standard, 900);
  await standard.close();
  const small = await page(390, true, false, 1);
  await video(small, 600);
  await small.close();
  await slim.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    });
  });
  await video(slim, 600);
  for (const id of [32, 48]) {
    await visit(slim, path(id));
    assert.equal(await slim.locator(".spinSurface").count(), 0);
    await slim.locator(".thumbs button").last().click();
    await slim.locator(".photo").click();
    assert.equal(
      await slim.locator(".lightbox image").getAttribute("href"),
      "/studio/" + id + "-1.svg",
    );
    await slim.locator(".lightbox button").click();
    await secure(slim);
  }
  const low = await page(320, true, true);
  await visit(low, "/");
  await low.locator(".spinSurface").tap();
  await low.waitForSelector("[data-flat][data-rendered] .spinSurface img");
  assert.equal(
    await low.locator(".spinSurface img").getAttribute("src"),
    "/studio/8-front-840.webp",
  );
  assert.equal(
    await low.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.includes(".glb")),
    ),
    false,
  );
  await secure(low);
  await wide.route("**/*.glb.gz", (r) => r.abort());
  await visit(wide, path(12));
  await wide.locator(".spinSurface").click();
  await wide.waitForSelector("[data-flat][data-rendered] .spinSurface img");
  await wide.unroute("**/*.glb.gz");
  await visit(wide, path(8));
  await wide.locator(".spinSurface").click();
  await wide.waitForSelector("[data-rendered] canvas");
  await wide
    .locator("canvas")
    .evaluate((c) =>
      c.getContext("webgl2").getExtension("WEBGL_lose_context")?.loseContext(),
    );
  await wide.waitForSelector("[data-flat]");
  assert(await wide.locator(".photo img").isVisible());
  await wide.locator(".spinOnce").click();
  await wide.waitForSelector("[data-flat][data-rendered] .spinSurface img");
  await secure(wide);
  assert.deepEqual(errors, []);
  console.log(
    browser.browserType().name(),
    browser.version(),
    "static, kiosk, blocked model and lost-context recovery passed",
  );
} finally {
  await browser.close();
  local.close();
}
