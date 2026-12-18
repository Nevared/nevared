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

async function page(width, reduced = false, offline = false) {
  const mobile = width < 600;
  const p = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 940 },
    reducedMotion: reduced ? "reduce" : "no-preference",
    hasTouch: mobile,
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
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === "webgl2" && offline) return null;
        const gl = get.call(this, type, ...args);
        if (type === "webgl2" && gl) {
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
async function open(p) {
  await p.locator(".openModel").click();
  await p.waitForSelector(".viewControls:visible");
}
async function close(p) {
  await p.locator(".viewClose").click();
  await p.locator(".explorer").waitFor({ state: "detached" });
  assert.equal(
    await p.evaluate(
      () => document.activeElement === document.querySelector(".openModel"),
    ),
    true,
  );
  await secure(p);
}
async function checkModel(p, id, reduced = false) {
  await visit(p, path(id));
  await open(p);
  const canvas = p.locator(".explorer canvas");
  assert(await canvas.isVisible(), "Expected WebGL for " + id);
  await p.waitForFunction(() => studioChecks.frames > 0);
  assert.deepEqual(
    await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes(".glb"))
        .map((r) => new URL(r.name).pathname),
    ),
    ["/studio/nevared-" + id + ".glb.gz"],
  );
  const frameCount = await idle(p);
  const bounds = await canvas.boundingBox();
  assert(bounds.width > 245 && bounds.height > 180);
  assert.equal(await p.locator(".viewSpin").isVisible(), !reduced);
  await p.locator('[data-view="1"]').click();
  await p.waitForFunction((n) => studioChecks.frames > n, frameCount);
  if (reduced) assert.equal(await idle(p), frameCount + 1);
  else {
    await pause(1350);
    assert((await idle(p)) > frameCount + 2);
  }
  const before = await p.evaluate(() => studioChecks.frames);
  await canvas.focus();
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("+");
  await p.waitForFunction((n) => studioChecks.frames > n, before);
  const x = bounds.x + bounds.width * 0.45,
    y = bounds.y + bounds.height * 0.46;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 75, y - 22, { steps: 4 });
  await p.mouse.up();
  await p.locator('[data-action="minus"]').click();
  await p.locator('[data-view="2"]').click();
  assert.equal(
    await p.locator('[data-view="2"]').getAttribute("aria-pressed"),
    "true",
  );
  if (!reduced) {
    await p.locator(".viewSpin").click();
    await pause(250);
    assert.equal(
      await p.locator(".viewSpin").getAttribute("aria-pressed"),
      "true",
    );
    await p.locator(".viewSpin").click();
    await idle(p);
  }
  await p.locator('[data-action="reset"]').click();
  assert.equal(
    await p.locator('[data-view="0"]').getAttribute("aria-pressed"),
    "true",
  );
  if (id === 8 && !reduced) {
    await secure(p);
    await p.evaluate(axe);
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document.querySelector(".explorer"), {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          },
        })
      ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
    assert.deepEqual(issues, []);
  }
  await close(p);
  console.log(
    id,
    reduced ? "reduced motion" : "animated",
    "model, keyboard, drag, zoom, idle, focus passed",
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
    return v.currentTime > 3.04 && !v.paused && !v.hidden;
  });
  assert.deepEqual(await player.evaluate((v) => [v.videoWidth, v.duration]), [
    w,
    9,
  ]);
  await play.click();
  assert(await player.evaluate((v) => v.paused));
  await p.locator('[data-chapter="2"]').click();
  await play.click();
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 6.04,
  );
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await p.waitForFunction(() => document.querySelector("video").paused);
  await secure(p);
  console.log(
    w,
    "on-demand video, chapter selection, pause outside viewport passed",
  );
}
try {
  const wide = await page(1440),
    slim = await page(390, true);
  for (const id of [8, 4, 12, 16, 24, "bank"])
    await checkModel(
      id === 8 || id === "bank" ? wide : slim,
      id,
      id !== 8 && id !== "bank",
    );
  await checkModel(slim, 8, true);
  await video(wide, 900);
  await video(slim, 600);
  for (const id of [32, 48]) {
    await visit(slim, path(id));
    assert.equal(await slim.locator(".openModel").count(), 0);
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
  await open(low);
  assert(await low.locator(".still").isVisible());
  await low.locator(".viewSteps button").nth(1).click();
  await low.locator(".still").evaluate((i) => i.decode());
  assert.equal(
    await low.locator(".still").getAttribute("src"),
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
  await close(low);
  await wide.route("**/*.glb.gz", (r) => r.abort());
  await visit(wide, path(4));
  await open(wide);
  assert(await wide.locator(".still").isVisible());
  await close(wide);
  await wide.unroute("**/*.glb.gz");
  await visit(wide, path(8));
  await open(wide);
  await wide
    .locator("canvas")
    .evaluate((c) =>
      c.getContext("webgl2").getExtension("WEBGL_lose_context")?.loseContext(),
    );
  await wide.locator(".still").waitFor({ state: "visible" });
  await close(wide);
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
