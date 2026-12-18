// A small, read-only renderer for this collection's embedded, quantized GLBs.
// No shader compiler download, lookup textures, external URLs or idle render loop.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat3 basis;
uniform vec3 center, lens, shift;
uniform vec2 tilt;
uniform float scale;
uniform vec2 anchor;
out vec3 surface, ray, point, stage, local;
out vec2 st;
vec3 orient(vec3 v){
  return vec3(v.x,v.y*tilt.x-v.z*tilt.y,v.y*tilt.y+v.z*tilt.x);
}
void main(){
  local = orient(position*scale);
  point = local+shift;
  stage = ((point-vec3(0,anchor.x,0))*basis)/anchor.y;
  vec3 camera = (point-center)*basis;
  surface = orient(normal)*basis;
  ray = vec3(0.,0.,lens.z)-camera;
  st = uv;
  gl_Position = vec4(camera.xy/lens.xy,-camera.z*1.54/lens.z,1.-camera.z/lens.z);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 surface, ray, point, stage, local;
in vec2 st;
uniform sampler2D graphic;
uniform vec3 paint, emission;
uniform float roughness, metal, led, isStation;
uniform bool textured, housing, tray;
out vec4 color;
// Studio reflections in camera space. Rougher polymers spread each softbox.
float softbox(vec3 r, vec3 axis, vec2 size, float blur){
  vec3 z=normalize(axis), x=normalize(cross(z,vec3(0,1,0))), y=cross(x,z);
  vec2 q=abs(vec2(dot(r,x),dot(r,y)))-size;
  vec2 edge=vec2(1.)-smoothstep(vec2(-blur),vec2(blur),q);
  return edge.x*edge.y*smoothstep(.05,.72,dot(z,r));
}
void main(){
  vec3 n=normalize(surface), v=normalize(ray);
  vec3 albedo = textured ? texture(graphic,st).rgb : vec3(1.);
  vec3 base=paint*albedo;
  vec3 key=normalize(vec3(-.72,.78,.64)-stage*.47);
  vec3 fill=normalize(vec3(.92,.19,.29)-stage*.51);
  float a=max(dot(n,key),0.), b=max(dot(n,fill),0.);
  vec3 lighting=vec3(.12,.17,.24)+max(0.,n.y*.17+.085)
    + a*vec3(.79,.83,.87) + b*vec3(.18,.26,.32);
  lighting*=clamp(.79+stage.y*.85-stage.x*.49,.39,1.36);
  vec3 r=normalize(reflect(-v,n)+stage*.75);
  float blur=.032+roughness*roughness*1.27;
  float box1=softbox(r, vec3(-.78,.08,.62),vec2(.19,.87),blur);
  float box2=softbox(r, vec3(.92,.43,-.44),vec2(.17,.66),blur);
  float box3=softbox(r, vec3(-.33,.72,-.53),vec2(.73,.23),blur);
  float rim=softbox(r,vec3(-.42,.15,-.9),vec2(.113,.91),blur);
  float strip=softbox(r,vec3(-.25,.8,.32),vec2(.79,.071),blur*.89);
  float reflectance=max(.065,1.-roughness*1.34);
  // Flag the horizontal deck to keep the terminal legible under the upper light.
  reflectance*=1.-.91*smoothstep(.74,.94,n.y);
  vec3 env=box1*vec3(1.98,2.06,2.11)+box2*vec3(.93,1.19,1.32)
     +box3*vec3(4.2,4.36,4.39)+rim*vec3(.85,3.17,2.65)
     +strip*vec3(3.8,4.5,4.7)+vec3(.08,.15,.19)*max(0.,.54+r.y);
  float edge=pow(1.-max(0.,dot(n,v)),4.);
  vec3 f0=mix(vec3(.035),base,metal);
  vec3 fresnel=mix(f0,vec3(.68),edge);
  float ao=mix(1.,.55+.45*smoothstep(0.,.118,point.y),isStation);
  vec3 bounce=vec3(0.);
  if(tray && point.z>.087){
    vec2 bevel=abs(local.xy)-vec2(.0508,.0139);
    float dock=length(vec2(max(abs(bevel.x)-.025,0.),bevel.y))-.0084;
    ao*=.12+.88*smoothstep(-.002,.007,dock);
    float arc=abs(length(vec2(abs(local.x)-.0765,local.y))-.02978);
    float halo=exp(-arc*320.)*smoothstep(.071,.081,abs(local.x));
    bounce=vec3(.001,.044,.017)*halo;
  }
  if(housing){
    // Contact shadow along each lip and under the screen pedestal.
    float bottom=abs(abs(local.y)-.0372);
    ao*=.56+.44*smoothstep(0.,.005,bottom);
    if(!tray && local.y>.038 && local.y<.047)
      ao*=.34+.66*smoothstep(.033,.099,length(vec2(local.x,local.z+.023)));
  }
  float coat=textured && emission.r>.35?.34:1.;
  vec3 c=ao*((1.-metal*.76)*base*lighting+
    coat*fresnel*(env*reflectance+vec3(.018,.034,.045))+
    edge*vec3(.022,.038,.046));
  c+=emission*albedo*led+bounce;
  if(isStation<.5 && textured)c+=max(albedo-.024,vec3(0.))*.36;
  c=mix(c,min(vec3(1.),.82+.18*(1.-exp(-max(c-.82,0.)*4.))),smoothstep(.82,1.,c));
  color=vec4(pow(max(c,0.),vec3(1./2.2)),1.);
}`;

async function modelData(id, signal) {
  const response = await fetch("/studio/nevared-" + id + ".glb.gz", { signal });
  if (!response.ok) throw Error("Model unavailable");
  let buffer = await response.arrayBuffer();
  // A CDN can provide either the gzip file or its decoded body.
  if (new Uint8Array(buffer)[0] === 31) {
    const raw = new Blob([buffer])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    buffer = await new Response(raw).arrayBuffer();
  }
  signal.throwIfAborted();
  const header = new DataView(buffer);
  if (
    buffer.byteLength > 1024 * 1024 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== buffer.byteLength
  )
    throw Error("Invalid geometry");
  const length = header.getUint32(12, true);
  const description = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, length)),
  );
  const bytes = (i) => {
    const view = description.bufferViews[i];
    return new Uint8Array(
      buffer,
      28 + length + (view.byteOffset || 0),
      view.byteLength,
    );
  };
  return { description, bytes };
}
function compile(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw Error(error);
  }
  gl.useProgram(program);
  return new Proxy(
    {},
    {
      get(target, key) {
        return (target[key] ??= gl.getUniformLocation(program, key));
      },
    },
  );
}
async function createScene(gl, id, signal) {
  const { description: g, bytes } = await modelData(id, signal);
  const u = compile(gl);
  const bank = id === "bank";
  const textures = await Promise.all(
    g.textures.map(async (tex) => {
      const im = g.images[tex.source];
      const bitmap = await createImageBitmap(
        new Blob([bytes(im.bufferView)], { type: im.mimeType }),
      );
      try {
        signal.throwIfAborted();
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.SRGB8_ALPHA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          bitmap,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(
          gl.TEXTURE_2D,
          gl.TEXTURE_MIN_FILTER,
          gl.LINEAR_MIPMAP_LINEAR,
        );
        gl.generateMipmap(gl.TEXTURE_2D);
        return t;
      } finally {
        bitmap.close();
      }
    }),
  );
  const materials = g.materials.map((mat) => {
    const p = mat.pbrMetallicRoughness;
    return {
      paint: p.baseColorFactor.slice(0, 3),
      e: mat.emissiveFactor || [0, 0, 0],
      metal: p.metallicFactor,
      r: p.roughnessFactor,
      tex: textures[p.baseColorTexture?.index],
      indicator: ["Dock arcs", "Diffuser", "Cell indicators"].includes(
        mat.name,
      ),
    };
  });
  function buffer(i, target) {
    const a = g.accessors[i];
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, bytes(a.bufferView), gl.STATIC_DRAW);
    return a;
  }
  const meshes = g.meshes.map((mesh) =>
    mesh.primitives.map((part) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      ["POSITION", "NORMAL", "TEXCOORD_0"].forEach((key, loc) => {
        if (part.attributes[key] === undefined) return;
        const a = buffer(part.attributes[key], gl.ARRAY_BUFFER);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(
          loc,
          a.type === "VEC2" ? 2 : 3,
          a.componentType,
          !!a.normalized,
          g.bufferViews[a.bufferView].byteStride || 0,
          a.byteOffset || 0,
        );
      });
      const index = buffer(part.indices, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      return { vao, index, mat: materials[part.material] };
    }),
  );
  const parts = g.scenes[g.scene].nodes.map((i) => {
    const n = g.nodes[i];
    const angle = bank
      ? -Math.PI / 2
      : n.rotation
        ? 2 * Math.atan2(n.rotation[0], n.rotation[3])
        : 0;
    return {
      tilt: [Math.cos(angle), Math.sin(angle)],
      scale: n.scale[0],
      tray: n.name.startsWith("Tray "),
      housing: n.name.startsWith("Tray ") || n.name === "Console",
      mesh: meshes[n.mesh],
      origin: n.translation,
      level: n.extras?.tier ?? 0,
      pickup: n.name === "Pickup",
    };
  });
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.uniform1i(u.graphic, 0);
  gl.uniform1f(u.isStation, bank ? 0 : 1);
  if (gl.getError() !== gl.NO_ERROR) throw Error("Display unavailable");
  const h = bank ? 0.141 : 0.247 + (+id / 4) * 0.0744;
  return function draw(p) {
    const { yaw, pitch, zoom, lift, pull } = p;
    const a = (yaw * Math.PI) / 180,
      b = (pitch * Math.PI) / 180;
    const sx = Math.sin(a),
      cx = Math.cos(a),
      sy = Math.sin(b),
      cy = Math.cos(b);
    const ratio = gl.drawingBufferWidth / gl.drawingBufferHeight;
    const gap = lift * 0.034;
    const height = h + (bank ? 0 : gap * (+id / 4 + 1.25));
    const overview = Math.max(0.418, height * 1.24, 0.39 / ratio);
    const macro = Math.max(0.243, 0.339 / ratio);
    const span =
      (bank
        ? Math.max(0.181, 0.113 / ratio)
        : overview * (1 - pull) + macro * pull) / zoom;
    const focus = bank ? 0 : height * 0.47;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.basis, false, [
      cx,
      0,
      -sx,
      -sx * sy,
      cy,
      -cx * sy,
      sx * cy,
      sy,
      cx * cy,
    ]);
    gl.uniform2f(u.anchor, focus, bank ? 0.147 : height);
    gl.uniform3f(
      u.center,
      0.044 * pull,
      focus * (1 - pull) + 0.057 * pull,
      0.17 * pull,
    );
    gl.uniform3f(
      u.lens,
      span * ratio * 0.5,
      span * 0.5,
      bank ? 0.68 : Math.max(1.25, height * 4),
    );
    for (const part of parts) {
      const [x, y, z] = part.origin;
      gl.uniform1f(u.scale, part.scale);
      gl.uniform1i(u.housing, part.housing ? 1 : 0);
      gl.uniform1i(u.tray, part.tray ? 1 : 0);
      gl.uniform2fv(u.tilt, part.tilt);
      gl.uniform3f(
        u.shift,
        x,
        y + gap * (part.level < 0 ? -0.25 : part.level),
        z + (part.pickup ? 0.155 * pull : 0),
      );
      for (const { vao, index, mat: m } of part.mesh) {
        gl.bindVertexArray(vao);
        if (m.tex) gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.uniform1i(u.textured, m.tex ? 1 : 0);
        gl.uniform1f(u.roughness, m.r);
        gl.uniform1f(u.metal, m.metal);
        gl.uniform1f(
          u.led,
          m.indicator ? 1 + 0.5 * Math.sin(pull * Math.PI) : 1,
        );
        gl.uniform3fv(u.paint, m.paint);
        gl.uniform3fv(u.emission, m.e);
        gl.drawElements(
          gl.TRIANGLES,
          index.count,
          index.componentType,
          index.byteOffset || 0,
        );
      }
    }
    gl.bindVertexArray(null);
  };
}

// Keep the native dialog and its keyboard/focus behavior even without WebGL.
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const ease = (t) => t * t * (3 - 2 * t);
let style;
function styles() {
  if (!style)
    style = new Promise((resolve, reject) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/viewer.css";
      link.onload = resolve;
      link.onerror = () => {
        style = null;
        link.remove();
        reject(Error("Unavailable"));
      };
      document.head.append(link);
    });
  return style;
}
const glyph = (path) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const control = (name, label, d) =>
  `<button type="button" data-action="${name}" aria-label="${label}" title="${label}">${glyph(d)}</button>`;
export async function openViewer(id) {
  if (!["4", "8", "12", "16", "24", "bank"].includes(id)) return;
  await styles();
  if (document.querySelector(".explorer")) return;
  const bank = id === "bank";
  const title = bank ? "NevaRed power bank" : "NevaRed " + id;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const views = bank
    ? [
        ["Front", "Brand mark and four charge indicators.", 163, 14, 1, 0, 0],
        [
          "Cables",
          "Three built-in cables tuck into the back.",
          17,
          11,
          1,
          0,
          0,
        ],
        ["Profile", "The reference pack is 17 mm thick.", 80, 23, 1.04, 0, 0],
      ]
    : [
        [
          "Overview",
          id + " docks in " + (+id === 4 ? "one tray." : +id / 4 + " trays."),
          31,
          17,
          1,
          0,
          0,
        ],
        [
          "Release",
          "The dock unlocks. Pull the bank straight out.",
          48,
          22,
          1,
          0,
          1,
        ],
        [
          "Modules",
          "Trays shown apart to illustrate the layout.",
          -25,
          12,
          1,
          1,
          0,
        ],
      ];
  const dlg = document.createElement("dialog");
  dlg.className = "explorer";
  dlg.setAttribute("aria-labelledby", "viewTitle");
  dlg.innerHTML = `<div class="viewBar"><span id="viewTitle">${title}</span><span class="viewNote">Reference model</span><button type="button" class="viewClose" autofocus aria-label="Close product viewer">${glyph("M6 6l12 12M18 6 6 18")}</button></div>
    <div class="viewSpace">
      <img class="still" alt="${title} product view">
      <canvas tabindex="0" hidden aria-label="${title} in 3D. Use the arrow keys to rotate, plus and minus to zoom and Home to reset."></canvas>
      <div class="viewTools" hidden>
        ${control("plus", "Zoom in", "M4 12h16M12 4v16")}
        ${control("minus", "Zoom out", "M4 12h16")}
        ${control("reset", "Reset view", "M3 5v6h6M3 11a9 9 0 1 1 2 7")}
      </div>
      <div role="status" class="viewLoad">Loading 3D…</div>
    </div>
    <div class="viewControls" hidden>
      <p class="viewHint">Drag to rotate</p>
      <div class="viewSteps" role="group" aria-label="Product views"></div>
      <p class="viewInfo" aria-live="polite"></p>
    </div>`;
  const get = (q) => dlg.querySelector(q);
  const canvas = get("canvas"),
    load = get(".viewLoad"),
    fallback = get(".still");
  fallback.src =
    document.querySelector(".machine img, .photo .render img")?.currentSrc ||
    "/studio/" + id + "-main-480.webp";
  const tools = get(".viewTools"),
    steps = get(".viewSteps"),
    controls = get(".viewControls");
  const lifecycle = new AbortController(),
    { signal } = lifecycle;
  const listen = (target, type, fn, other = {}) =>
    target.addEventListener(type, fn, { ...other, signal });
  document.body.append(dlg);
  dlg.showModal();
  let gl,
    draw,
    resize,
    raf = 0,
    tween = null,
    current = 0,
    visible = true,
    autoButton;
  let available = true;
  const pointers = new Map();
  const pose = (i) => {
    const [, , yaw, pitch, zoom, lift, pull] = views[i];
    return { yaw, pitch, zoom, lift, pull };
  };
  let p = pose(0);
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    tween = null;
    if (autoButton) {
      autoButton.textContent = "360°";
      autoButton.setAttribute("aria-label", "Rotate 360°");
      autoButton.setAttribute("aria-pressed", "false");
    }
  };
  function release() {
    stop();
    resize?.disconnect();
    draw = null;
    if (gl && !gl.isContextLost())
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    gl = null;
  }
  listen(dlg, "close", () => {
    lifecycle.abort();
    release();
    dlg.remove();
    document.querySelector("[data-model]")?.focus({ preventScroll: true });
  });
  listen(get(".viewClose"), "click", () => dlg.close());
  listen(dlg, "click", (e) => {
    const box = dlg.getBoundingClientRect();
    if (
      e.target === dlg &&
      (e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom)
    )
      dlg.close();
  });
  function stills() {
    if (signal.aborted || !available) return;
    available = false;
    release();
    tools.hidden = canvas.hidden = true;
    controls.hidden = fallback.hidden = false;
    load.hidden = true;
    get(".viewHint").textContent =
      "Static views · 3D unavailable on this device";
    const shots = bank
      ? [
          ["Front", "bank-brand"],
          ["Cables", "bank-read"],
          ["Angle", "bank-main"],
        ]
      : [
          ["Angle", id + "-main"],
          ["Front", id + "-front"],
          ...(id === "8" ? [["Docks", "8-tray"]] : []),
        ];
    steps.replaceChildren();
    shots.forEach(([label, file], index) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => {
        fallback.src = "/studio/" + file + "-840.webp";
        fallback.alt = title + " · " + label;
        [...steps.children].forEach((n, i) =>
          n.setAttribute("aria-pressed", i === index),
        );
      };
      steps.append(b);
    });
    steps.children[0].click();
    get(".viewInfo").textContent = "Configuration and finish may vary.";
  }
  function request() {
    if (!raf && draw && visible && !document.hidden)
      raf = requestAnimationFrame(paint);
  }
  function paint(time) {
    raf = 0;
    if (!draw || !visible || document.hidden) return;
    if (tween) {
      const { from, to, duration, spin } = tween;
      tween.start ??= time;
      const t = clamp((time - tween.start) / duration, 0, 1);
      for (const k of Object.keys(to)) {
        let mix = ease(t);
        if (spin) mix = t * t * t * (10 + t * (-15 + 6 * t));
        if (k === "pull" && to.pull === 1 && from.pull === 0) {
          // Short mechanical release, hold for pickup, then the manual pull.
          mix =
            0.2 * ease(clamp(t / 0.31, 0, 1)) +
            0.8 * ease(clamp((t - 0.44) / 0.56, 0, 1));
        }
        p[k] = from[k] + (to[k] - from[k]) * mix;
      }
      if (t === 1) stop();
      else request();
    }
    draw(p);
    fallback.hidden = true;
    load.hidden = true;
  }
  function move(to, duration = 720, spin = false) {
    stop();
    if (reduced.matches || duration === 0) {
      Object.assign(p, to);
    } else {
      if (!spin && "yaw" in to)
        to.yaw += 360 * Math.round((p.yaw - to.yaw) / 360);
      tween = { from: { ...p }, to, duration, spin };
    }
    request();
  }
  function choose(index, animate = true) {
    current = index;
    dlg.classList.toggle("macro", !bank && index === 1);
    [...steps.querySelectorAll("[data-view]")].forEach((b, i) =>
      b.setAttribute("aria-pressed", i === index),
    );
    get(".viewInfo").textContent = views[index][1];
    move(pose(index), animate ? (index === 1 && !bank ? 1230 : 790) : 0);
  }
  function configure() {
    tools.hidden = controls.hidden = canvas.hidden = false;
    canvas.setAttribute("role", "img");
    views.forEach(([name], index) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.dataset.view = String(index);
      listen(b, "click", () => choose(index));
      steps.append(b);
    });
    autoButton = document.createElement("button");
    autoButton.className = "viewSpin";
    autoButton.hidden = reduced.matches;
    listen(autoButton, "click", () => {
      if (tween?.spin) {
        stop();
        return;
      }
      move({ yaw: p.yaw + 360 }, 5400, true);
      autoButton.textContent = "Pause";
      autoButton.setAttribute("aria-label", "Pause rotation");
      autoButton.setAttribute("aria-pressed", "true");
    });
    steps.append(autoButton);
    const zoom = (factor) => {
      stop();
      p.zoom = clamp(p.zoom * factor, 0.74, bank ? 2.25 : 3.45);
      request();
    };
    const rotate = (dx, dy) => {
      stop();
      p.yaw += dx;
      p.pitch = clamp(p.pitch + dy, -80, 84);
      request();
    };
    listen(get('[data-action="plus"]'), "click", () => zoom(1.18));
    listen(get('[data-action="minus"]'), "click", () => zoom(1 / 1.18));
    listen(get('[data-action="reset"]'), "click", () => choose(0));
    listen(canvas, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const actions = {
        ArrowLeft: () => rotate(15, 0),
        ArrowRight: () => rotate(-15, 0),
        ArrowUp: () => rotate(0, 10),
        ArrowDown: () => rotate(0, -10),
        Home: () => choose(0),
        "+": () => zoom(1.18),
        "=": () => zoom(1.18),
        "-": () => zoom(1 / 1.18),
      };
      if (Object.hasOwn(actions, e.key)) {
        e.preventDefault();
        actions[e.key]();
      }
    });
    listen(
      canvas,
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.00185));
      },
      { passive: false },
    );
    listen(canvas, "pointerdown", (e) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      stop();
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const separation = () => {
      const [[a, b], [c, d]] = [...pointers.values()];
      return Math.max(2, Math.hypot(a - c, b - d));
    };
    listen(canvas, "pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      const [x, y] = pointers.get(e.pointerId);
      const gap = pointers.size === 2 ? separation() : 0;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (gap) zoom(separation() / gap);
      else rotate((x - e.clientX) * 0.4, (e.clientY - y) * 0.31);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      listen(canvas, type, (e) => pointers.delete(e.pointerId));
    listen(reduced, "change", () => {
      autoButton.hidden = reduced.matches;
      if (reduced.matches) choose(current, false);
    });
    listen(document, "visibilitychange", () => {
      if (document.hidden) {
        stop();
        pointers.clear();
      } else request();
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (!visible) stop();
        else request();
      });
      observer.observe(canvas);
      signal.addEventListener("abort", () => observer.disconnect());
    }
    resize = new ResizeObserver(() => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const compact =
        navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2;
      const dpr = Math.min(
        Math.max(devicePixelRatio || 1, compact ? 1 : 1.5),
        compact ? 1.5 : 2,
        Math.sqrt((compact ? 860000 : 2100000) / (w * h)),
      );
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      request();
    });
    resize.observe(canvas);
    choose(0, false);
  }
  try {
    if (
      !window.DecompressionStream ||
      !window.createImageBitmap ||
      (navigator.deviceMemory && navigator.deviceMemory <= 1)
    )
      return stills();
    gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    if (!gl) return stills();
    listen(canvas, "webglcontextlost", stills);
    draw = await createScene(gl, id, signal);
    if (!signal.aborted && available) configure();
  } catch (error) {
    if (!signal.aborted) {
      console.warn("Static product views selected.", error.message);
      stills();
    }
  }
}
