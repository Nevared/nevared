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

async function modelData(data, signal) {
  const response = await data;
  if (!response?.ok) throw Error("Model unavailable");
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
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const ease = (x) => x * x * (3 - 2 * x);
const radians = Math.PI / 180;
// One camera drives the shader and pointer picking. Its initial pose is the studio camera.
function camera(p, ratio, id, hero) {
  const bank = id === "bank",
    a = p.yaw * radians,
    b = p.pitch * radians,
    r = p.roll * radians;
  const sx = Math.sin(a),
    cx = Math.cos(a),
    sy = Math.sin(b),
    cy = Math.cos(b);
  const right = [cx, 0, -sx],
    up = [-sx * sy, cy, -cx * sy],
    depth = [sx * cy, sy, cx * cy];
  const x = right.map((v, i) => v * Math.cos(r) + up[i] * Math.sin(r));
  const y = up.map((v, i) => v * Math.cos(r) - right[i] * Math.sin(r));
  const gap = p.lift * 0.034,
    count = bank ? 0 : +id / 4,
    h = 0.247 + count * 0.0744;
  const height = h + gap * (count + 1.25),
    focus = bank ? 0 : height * (hero ? 0.46 : 0.465);
  const dist = bank ? 0.675 : 1.81 + (hero ? 0 : h);
  const center = [0, focus, hero ? 0.004 : 0];
  // A little extra breathing room for the extended pack, without jumping to a close-up.
  const reach = clamp((p.pull - 0.032) / 0.123, 0, 1);
  center[2] += reach * 0.045;
  const span = bank
    ? 0.174
    : Math.max(0.433, height * 1.29) * (hero ? 0.97 : 1) + reach * 0.046;
  const width = (span * Math.max(1, ratio)) / p.zoom;
  return {
    x,
    y,
    depth,
    center,
    gap,
    focus,
    height,
    width,
    dist,
    viewHeight: width / ratio,
  };
}
// Intersect the view ray with each outer lens. Thin gaps belong to the closest dock.
function pick(c, slots, pose, rect, x, y) {
  if (!slots.length || c.depth[2] < 0.08 || !rect.width || !rect.height)
    return null;
  const u = ((x - rect.left) / rect.width - 0.5) * c.width;
  const v = (0.5 - (y - rect.top) / rect.height) * c.viewHeight;
  const eye = c.center.map((n, i) => n + c.depth[i] * c.dist);
  const ray = c.x.map((n, i) => n * u + c.y[i] * v - c.depth[i] * c.dist);
  if (ray[2] >= 0) return null;
  let best = Infinity,
    hit = null;
  for (const slot of slots) {
    const [sx, sy, sz] = slot.origin;
    const z = sz + 0.07055 + (slot.index === pose.slot ? pose.pull : 0);
    const t = (z - eye[2]) / ray[2];
    const dx = eye[0] + ray[0] * t - sx;
    const dy = eye[1] + ray[1] * t - sy - slot.level * c.gap;
    const score = (dx / 0.044) ** 2 + (dy / 0.016) ** 2;
    if (t > 0 && score < 1.32 && score < best) {
      best = score;
      hit = slot.index;
    }
  }
  return hit;
}

async function createScene(gl, id, hero, signal, data) {
  const { description: g, bytes } = await modelData(data, signal);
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
      index:
        n.name === "Pickup"
          ? 4
          : n.name.startsWith("Pack ")
            ? Number(n.name.slice(5))
            : null,
    };
  });
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.uniform1i(u.graphic, 0);
  gl.uniform1f(u.isStation, bank ? 0 : 1);
  if (gl.getError() !== gl.NO_ERROR) throw Error("Display unavailable");
  const slots = parts.filter((part) => part.index != null);
  const full = slots.find((slot) => slot.index === 4)?.mesh;
  const seated = slots.find((slot) => slot.index === 1)?.mesh;
  let last;
  function draw(p) {
    const ratio = gl.drawingBufferWidth / gl.drawingBufferHeight;
    const cam = camera(p, ratio, id, hero);
    last = cam;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.basis, false, [...cam.x, ...cam.y, ...cam.depth]);
    gl.uniform2f(u.anchor, cam.focus, bank ? 0.147 : cam.height);
    gl.uniform3fv(u.center, cam.center);
    gl.uniform3f(u.lens, cam.width * 0.5, cam.viewHeight * 0.5, cam.dist);
    for (const part of parts) {
      const [x, y, z] = part.origin;
      const selected = part.index === p.slot;
      // Only one full pack is needed. Reuse it in the selected bay and leave a cap in every other one.
      const mesh = part.index == null ? part.mesh : selected ? full : seated;
      gl.uniform1f(u.scale, part.scale);
      gl.uniform1i(u.housing, part.housing ? 1 : 0);
      gl.uniform1i(u.tray, part.tray ? 1 : 0);
      gl.uniform2fv(u.tilt, part.tilt);
      gl.uniform3f(
        u.shift,
        x,
        y + cam.gap * (part.level < 0 ? -0.25 : part.level),
        z + (selected ? p.pull : 0),
      );
      for (const { vao, index, mat: m } of mesh) {
        gl.bindVertexArray(vao);
        if (m.tex) gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.uniform1i(u.textured, m.tex ? 1 : 0);
        gl.uniform1f(u.roughness, m.r);
        gl.uniform1f(u.metal, m.metal);
        gl.uniform1f(
          u.led,
          m.indicator && part.level === slots[p.slot - 1]?.level
            ? 1 + 0.56 * Math.sin((Math.PI * p.pull) / 0.155)
            : 1,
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
  }
  function hit(p, x, y) {
    const rect = gl.canvas.getBoundingClientRect();
    return pick(
      last || camera(p, rect.width / rect.height, id, hero),
      slots,
      p,
      rect,
      x,
      y,
    );
  }
  return { draw, hit };
}

export async function mount(stage, canvas, gl, data, controller) {
  const { signal } = controller,
    id = stage.dataset.model,
    bank = id === "bank",
    hero = stage.classList.contains("showcase");
  const get = (s) => stage.querySelector(s),
    surface = get(".spinSurface"),
    status = get(".spinStatus"),
    button = get(".flipBank"),
    spin = get(".spinOnce"),
    layers = get(".layers"),
    reset = get(".spinReset"),
    zoom = get(".spinZoom");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const start = {
    yaw: bank ? -21.54 : hero ? 33 : 31,
    pitch: bank ? 36.97 : hero ? 20 : 17,
    roll: bank ? -149.72 : 0,
    zoom: 1,
    lift: 0,
    slot: 4,
    pull: hero ? 0.032 : 0,
  };
  const p = { ...start };
  let scene,
    frame = 0,
    visible = true,
    used = false,
    flat = false,
    shot = 0;
  let out = false,
    raised = false,
    angle = null,
    travel = null,
    scale = null;
  let resize, intersection;
  const views = bank
    ? [
        ["bank-main", "Cable side"],
        ["bank-brand", "NevaRed logo"],
        ["bank-read", "Cable details"],
      ]
    : [
        [id + "-main", "Angled view"],
        [id + "-front", "Front view"],
        ...(id === "8" ? [["8-tray", "Dock detail"]] : []),
      ];
  const active = () =>
    stage.hasAttribute("data-inline") && visible && !document.hidden;
  const label = (b, title) => {
    if (b) {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
  };
  function controls() {
    const spinning = !!angle?.spin;
    surface.setAttribute("aria-pressed", out);
    if (button) {
      button.querySelector("span").textContent = out
        ? "Flip back"
        : "Flip over";
      button.setAttribute("aria-pressed", out);
    }
    spin.querySelector("span").textContent = spinning
      ? "Pause"
      : "Drag to spin";
    spin.setAttribute("aria-pressed", spinning);
    label(
      spin,
      spinning
        ? "Pause rotation"
        : reduced.matches
          ? "Turn a quarter turn"
          : "Rotate 360 degrees",
    );
    spin.setAttribute(
      "aria-label",
      spinning
        ? "Pause rotation"
        : "Drag to spin or press for a " +
            (reduced.matches ? "quarter" : "full") +
            " turn",
    );
    surface.setAttribute(
      "aria-label",
      `NevaRed ${bank ? "power bank" : id}. ${bank ? "Flip over" : out ? "Press to dock the power bank" : "Press to eject a power bank"}. Drag or use arrow keys to rotate. Use plus or minus to zoom and Home to reset.`,
    );
    if (layers) {
      layers.setAttribute("aria-pressed", raised);
      label(layers, raised ? "Reassemble station" : "Show modules");
    }
    if (zoom) {
      const close = (scale?.to.zoom ?? p.zoom) > 1.01;
      zoom.setAttribute("aria-pressed", close);
      label(zoom, close ? "Zoom out" : "Zoom in");
    }
  }
  function request() {
    if (!frame && scene && used && active())
      frame = requestAnimationFrame(paint);
  }
  function suspend() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (angle?.spin) {
      angle = null;
      controls();
    }
  }
  function measure() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const compact =
      navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2;
    const dpr = Math.min(
      Math.max(devicePixelRatio || 1, compact ? 1 : 1.5),
      compact ? 1.5 : 2,
      Math.sqrt((compact ? 700000 : 1450000) / (w * h)),
    );
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    request();
  }
  function transition(to, ms, spin = false) {
    if ("yaw" in to && !spin)
      to.yaw += 360 * Math.round((p.yaw - to.yaw) / 360);
    if (!ms || reduced.matches) {
      Object.assign(p, to);
      return null;
    }
    return { from: { ...p }, to, ms, spin };
  }
  function step(tween, time) {
    if (!tween) return null;
    tween.start ??= time;
    const t = reduced.matches
      ? 1
      : clamp((time - tween.start) / tween.ms, 0, 1);
    const { from, to } = tween;
    let progress = tween.spin ? t * t * t * (10 + t * (-15 + 6 * t)) : ease(t);
    if (to.pull === 0.155 && from.pull < 0.02) {
      progress =
        0.2 * ease(clamp(t / 0.29, 0, 1)) +
        0.8 * ease(clamp((t - 0.39) / 0.61, 0, 1));
    }
    for (const key of Object.keys(to))
      p[key] = from[key] + (to[key] - from[key]) * progress;
    if (t < 1) return tween;
    Object.assign(p, to);
    return null;
  }
  function paint(time) {
    frame = 0;
    if (!active() || !scene) return;
    const spinning = angle?.spin;
    angle = step(angle, time);
    travel = step(travel, time);
    scale = step(scale, time);
    scene.draw(p);
    if (!stage.hasAttribute("data-rendered"))
      stage.setAttribute("data-rendered", "");
    if (spinning && !angle) controls();
    if (angle || travel || scale) request();
  }
  function still(index) {
    shot = (index + views.length) % views.length;
    const [name, desc] = views[shot];
    const img = new Image();
    img.alt = "";
    img.draggable = false;
    img.onload = () => {
      if (name !== views[shot][0]) return;
      surface.replaceChildren(img);
      stage.setAttribute("data-rendered", "");
      status.textContent = desc;
    };
    img.src = "/studio/" + name + "-840.webp";
  }
  function fallback() {
    if (flat) return;
    flat = true;
    suspend();
    scene = null;
    resize?.disconnect();
    intersection?.disconnect();
    if (gl && !gl.isContextLost())
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    controller.abort();
    stage.setAttribute("data-flat", "");
    stage.removeAttribute("data-rendered");
    canvas.remove();
    if (layers) layers.hidden = true;
    if (zoom) zoom.hidden = true;
    if (button) button.hidden = true;
    surface.removeAttribute("aria-pressed");
    spin.firstElementChild.remove();
    spin.querySelector("span").textContent = "Next photo";
    label(spin, "Next photo");
    surface.setAttribute(
      "aria-label",
      "Next product photo. Interactive rendering unavailable.",
    );
    reset.hidden = false;
    status.textContent = "Photo views";
  }
  function toggle(slot) {
    out = !out;
    if (bank) {
      angle = transition(
        out
          ? { yaw: 164, pitch: 14, roll: 0 }
          : { yaw: start.yaw, pitch: start.pitch, roll: start.roll },
        740,
      );
      status.textContent = out
        ? "Brand and charge indicators"
        : "Built-in cables";
      return;
    }
    if (out) {
      const lastSlot = p.slot;
      p.slot = slot || 4;
      // The hero still shows the fourth pack already unlocked by 32 mm.
      if (p.slot !== lastSlot) p.pull = 0;
      const facing = Math.cos(p.yaw * radians);
      const direction =
        facing > 0.96 || facing < 0.12
          ? p.slot % 2
            ? 1
            : -1
          : Math.sign(Math.sin(p.yaw * radians));
      const yaw =
        direction *
        clamp(
          Math.abs(Math.atan2(Math.sin(p.yaw * radians), facing) / radians),
          34,
          52,
        );
      angle = transition({ yaw, pitch: clamp(p.pitch, 13, 20), lift: 0 }, 530);
      raised = false;
      scale = transition({ zoom: 1 }, 460);
      travel = transition({ pull: 0.155 }, p.pull > 0.025 ? 800 : 1050);
      status.textContent = "Battery released. Tap again to return.";
    } else {
      travel = transition({ pull: 0 }, 670);
      status.textContent = "Battery returned.";
    }
    stage.dataset.bay = out ? String(p.slot) : "";
  }
  function act(action, a, b) {
    if (flat) {
      still(
        action === "reset" ? 0 : action === "drag" ? (a > 0 ? 1 : 0) : shot + 1,
      );
      return;
    }
    const wasSpinning = angle?.spin;
    if (wasSpinning) angle = null;
    if (!used) {
      used = true;
      measure();
    }
    if (action === "reset" && document.activeElement === reset)
      surface.focus({ preventScroll: true });
    reset.hidden = action === "reset";
    switch (action) {
      case "tap":
        toggle(a != null && !out ? scene.hit(p, a, b) : null);
        break;
      case "drag":
        p.lift = raised ? 1 : 0;
        angle = null;
        p.yaw -= a;
        p.pitch = clamp(p.pitch + b, -72, 76);
        break;
      case "spin":
        if (!wasSpinning) {
          if (reduced.matches) p.yaw += 90;
          else angle = transition({ yaw: p.yaw + 360 }, 4700, true);
        }
        break;
      case "zoom":
        if (a) {
          scale = null;
          p.zoom = clamp(p.zoom * a, 0.8, 2.8);
        } else
          scale = transition(
            { zoom: (scale?.to.zoom ?? p.zoom) > 1.01 ? 1 : 1.52 },
            350,
          );
        break;
      case "layers":
        raised = !raised;
        out = false;
        stage.dataset.bay = "";
        travel = transition({ pull: 0 }, 400);
        scale = transition({ zoom: 1 }, 450);
        angle = transition(
          {
            lift: raised ? 1 : 0,
            yaw: raised ? -26 : start.yaw,
            pitch: raised ? 13 : start.pitch,
          },
          750,
        );
        status.textContent = raised
          ? "Exterior trays shown apart."
          : "Station reassembled.";
        break;
      case "reset":
        out = raised = false;
        stage.dataset.bay = "";
        angle = transition(
          { yaw: start.yaw, pitch: start.pitch, roll: start.roll, lift: 0 },
          530,
        );
        travel = transition({ pull: 0 }, 440);
        scale = transition({ zoom: 1 }, 410);
        status.textContent = "View reset.";
        break;
    }
    controls();
    request();
  }
  function hover(x, y) {
    if (!scene || bank || angle?.spin) return;
    surface.toggleAttribute("data-hit", out || !!scene.hit(p, x, y));
  }
  try {
    if (!gl) throw Error("No 3D context");
    canvas.addEventListener("webglcontextlost", fallback, { signal });
    scene = await createScene(gl, id, hero, signal, data);
    signal.throwIfAborted();
    resize = new ResizeObserver(measure);
    resize.observe(canvas);
    measure();
    if ("IntersectionObserver" in window) {
      intersection = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) request();
        else suspend();
      });
      intersection.observe(surface);
    }
    document.addEventListener(
      "visibilitychange",
      () => (document.hidden ? suspend() : request()),
      { signal },
    );
    reduced.addEventListener(
      "change",
      () => {
        if (angle?.spin) angle = null;
        controls();
        request();
      },
      { signal },
    );
    controls();
  } catch {
    fallback();
  }
  return {
    act,
    hover,
    suspend,
    resume: () => {
      if (!flat) measure();
      request();
    },
  };
}
