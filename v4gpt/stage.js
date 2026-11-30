import {
  clamp,
  mixPoints,
  randomPoints,
  rotate,
  smooth,
  TAU,
} from "./geometry.js";
import { describe, drawExhibit, motionLimits, nextStep } from "./scenes.js";

const stars = randomPoints(130, 179);
const movingScenes = new Set([
  "breakfast",
  "spill",
  "choir",
  "ocean",
  "variation",
  "surface",
  "erase",
  "trench",
  "finale",
]);
const tiltedScenes = new Set([
  "breakfast",
  "spill",
  "choir",
  "pluck",
  "ocean",
  "copy",
  "variation",
  "archive",
  "surface",
  "erase",
  "trench",
  "address",
  "finale",
]);
const mono = "Plex, monospace";
const round = (value) => Math.round(value * 100) / 100;

function projector(model, width, height) {
  const unit = Math.min(width / 361, height / 234) * model.zoom;
  return (point) => {
    const [x, y, z] = rotate(point, model.yaw, model.pitch);
    const scale = (unit * 490) / (490 - z);
    return [width * 0.5 + x * scale, height * 0.51 + y * scale];
  };
}

function paintSky(context, width, height, ink) {
  const glow = context.createRadialGradient(
    width * 0.5,
    height * 0.42,
    6,
    width * 0.5,
    height * 0.42,
    Math.max(width, height) * 0.68,
  );
  glow.addColorStop(0, "#293d51");
  glow.addColorStop(0.44, "#17283c");
  glow.addColorStop(1, "#0b1422");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.lineWidth = 0.6;
  context.strokeStyle = "#8396ab1e";
  context.beginPath();
  for (let x = (width * 0.5) % 23; x < width; x += 23) {
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }
  for (let y = (height * 0.51) % 23; y < height; y += 23) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();

  context.strokeStyle = ink + "26";
  const r = Math.min(width * 0.44, height * 0.49);
  context.beginPath();
  for (const scale of [0.78, 0.91, 1.04]) {
    context.moveTo(width * 0.5 + r * scale, height * 0.51);
    context.ellipse(
      width * 0.5,
      height * 0.51,
      r * scale,
      r * scale * 0.87,
      0,
      0,
      TAU,
    );
  }
  context.stroke();

  for (const [x, y, light] of stars) {
    context.fillStyle = light > 0.96 ? ink + "a4" : "#bfcfe846";
    context.fillRect(
      x * width,
      y * height,
      0.48 + light * 1.05,
      0.48 + light * 1.05,
    );
  }
}

function writeInscription(context, text, width, height) {
  context.fillStyle = "#bcd1e92a";
  context.font = `italic ${clamp(width / 15.5, 19, 39)}px Instrument, Georgia, serif`;
  context.textAlign = "left";
  const words = text.split(" ");
  let line = "";
  let y = height * 0.28;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (line && context.measureText(trial).width > width * 0.63) {
      context.fillText(line, width * 0.1, y);
      line = word;
      y += clamp(width / 15, 20, 39);
    } else line = trial;
  }
  context.fillText(line, width * 0.1, y);
}

function paintItem(context, item, project, alpha) {
  context.globalAlpha = alpha * (item.alpha ?? 1);
  if (item.points) {
    if (item.points.length < 2) return;
    context.beginPath();
    for (const [i, point] of item.points.entries()) {
      const [x, y] = project(point);
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    if (item.fill) {
      context.fillStyle = item.fill;
      context.fill();
    }
    context.strokeStyle = item.color;
    context.lineWidth = item.width;
    context.stroke();
    return;
  }
  const [x, y] = project(item.point);
  if (item.value !== undefined) {
    context.fillStyle = item.color;
    context.font = "10px " + mono;
    context.textAlign = item.align;
    context.fillText(item.value, x, y);
    return;
  }
  if (item.halo) {
    const radius = item.radius * 3;
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, item.color + "bd");
    glow.addColorStop(1, item.color + "00");
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.fillStyle = item.color;
  context.beginPath();
  context.arc(x, y, item.radius, 0, TAU);
  context.fill();
}

function escapeText(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function svgItem(item, project) {
  if (item.points) {
    if (item.points.length < 2) return "";
    const points = item.points
      .map((point) => project(point).map(round).join(","))
      .join(" ");
    return `<polyline points="${points}" fill="${item.fill || "none"}" stroke="${item.color}" stroke-width="${item.width}" opacity="${item.alpha}"/>`;
  }
  const [x, y] = project(item.point).map(round);
  if (item.value !== undefined) {
    const anchor = { left: "start", center: "middle", right: "end" }[
      item.align
    ];
    return `<text x="${x}" y="${y}" fill="${item.color}" text-anchor="${anchor}" font-size="10">${escapeText(item.value)}</text>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${item.radius}" fill="${item.color}" opacity="${item.alpha}"/>`;
}

export function createStage(plate, canvas, diagram, onChange) {
  let context = null;
  try {
    context = canvas.getContext("2d");
  } catch {
    // The simplified exhibit is also the automatic canvas fallback.
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pointers = new Map();
  let gesture = false;
  let frame = 0;
  let last = 0;
  let shown;
  let transition;
  let flat = !context;
  let model;
  let width = 0;
  let height = 0;

  function effectiveModel() {
    return { ...model, still: flat || reduced.matches, flat };
  }

  function notify() {
    if (model) onChange(describe(effectiveModel()), model.step);
  }

  function paint() {
    if (!model || !width || !height) return;
    const view = effectiveModel();
    const scene = drawExhibit(view);
    const project = projector(view, width, height);
    const fade = transition ? smooth(transition.age / 0.62) : 1;
    if (flat) {
      diagram.innerHTML = `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}"><g stroke-linecap="round">${scene.items.map((item) => svgItem(item, project)).join("")}</g></svg>`;
    } else {
      const density = Math.min(devicePixelRatio || 1, 2);
      const px = Math.round(width * density);
      const py = Math.round(height * density);
      if (canvas.width !== px || canvas.height !== py) {
        canvas.width = px;
        canvas.height = py;
      }
      context.setTransform(density, 0, 0, density, 0, 0);
      context.globalAlpha = 1;
      context.lineCap = "round";
      context.lineJoin = "round";
      paintSky(context, width, height, model.accent);
      writeInscription(context, model.inscription, width, height);
      if (fade < 1) {
        const earlier = projector(transition.view, width, height);
        for (const item of transition.scene.items)
          paintItem(context, item, earlier, 1 - fade);
        const from = transition.scene.carrier.map(earlier);
        const to = scene.carrier.map(project);
        const points = from.map((point, i) => mixPoints(point, to[i], fade));
        paintItem(
          context,
          { points, color: model.accent, width: 1.8 },
          (point) => point,
          Math.sin(fade * Math.PI) * 0.84,
        );
      }
      for (const item of scene.items)
        paintItem(context, item, project, fade < 1 ? fade : 1);
      context.globalAlpha = 1;
    }
    if (fade === 1) transition = null;
    shown = { scene, view };
    notify();
  }

  function active() {
    return (
      model &&
      !flat &&
      !reduced.matches &&
      !document.hidden &&
      width &&
      height &&
      (transition ||
        model.age < motionLimits[model.scene] ||
        movingScenes.has(model.scene))
    );
  }

  function schedule() {
    if (!frame && active()) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!active()) return;
    if (now - last >= 31) {
      const elapsed = Math.min((now - last) / 1000, 0.09);
      last = now;
      model.age += elapsed;
      model.time += elapsed;
      if (transition) transition.age += elapsed;
      paint();
    }
    schedule();
  }

  function update() {
    paint();
    last = performance.now();
    schedule();
  }

  function advance() {
    if (!model) return;
    model.step = nextStep(effectiveModel());
    model.age = effectiveModel().still ? motionLimits[model.scene] : 0;
    update();
  }

  function resize() {
    width = plate.clientWidth;
    height = plate.clientHeight;
    update();
  }

  function selectFlat(enabled) {
    flat = enabled || !context;
    canvas.hidden = flat;
    diagram.hidden = !flat;
    if (flat && model) {
      model.age = motionLimits[model.scene];
      transition = null;
    }
    resize();
  }

  function turn(dx, dy) {
    if (!tiltedScenes.has(model.scene)) return;
    model.yaw += dx;
    model.pitch = clamp(model.pitch + dy, -1.35, 0.9);
    update();
  }

  function changeZoom(value) {
    model.zoom = clamp(value, 1, 1.75);
    update();
  }

  plate.addEventListener("pointerdown", (event) => {
    if (!model || pointers.size >= 2 || event.button !== 0) return;
    plate.setPointerCapture(event.pointerId);
    if (!pointers.size) gesture = false;
    else gesture = true;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  });
  plate.addEventListener("pointermove", (event) => {
    const from = pointers.get(event.pointerId);
    if (!from) return;
    const to = [event.clientX, event.clientY];
    const [dx, dy] = to.map((v, i) => v - from[i]);
    if (!gesture && Math.hypot(dx, dy) < 4) return;
    gesture = true;
    pointers.set(event.pointerId, to);
    if (pointers.size === 2) {
      const other = Array.from(pointers.entries()).find(
        ([id]) => id !== event.pointerId,
      )[1];
      const length = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]);
      changeZoom((model.zoom * length(to)) / Math.max(1, length(from)));
    } else turn(dx * 0.012, dy * 0.01);
  });
  plate.addEventListener("pointerup", (event) => {
    if (pointers.delete(event.pointerId) && !gesture) advance();
  });
  plate.addEventListener("pointercancel", (event) =>
    pointers.delete(event.pointerId),
  );
  plate.addEventListener("lostpointercapture", (event) =>
    pointers.delete(event.pointerId),
  );

  new ResizeObserver(resize).observe(plate);
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", () => {
    if (reduced.matches && model) {
      model.age = motionLimits[model.scene];
      transition = null;
    }
    update();
  });
  document.fonts.ready.then(update);
  selectFlat(flat);

  return {
    show(passage, accent) {
      const scene = passage.scene;
      const spatial = tiltedScenes.has(scene);
      transition =
        shown && !flat && !reduced.matches ? { ...shown, age: 0 } : null;
      model = {
        scene,
        accent,
        inscription: passage.inscription,
        step: scene === "spill" || scene === "address" ? 1 : 0,
        age:
          scene === "breakfast" && !flat && !reduced.matches
            ? 0
            : motionLimits[scene],
        time: shown?.view.time ?? 0,
        yaw: spatial ? -0.13 : 0,
        pitch: spatial ? -0.47 : 0,
        zoom: 1,
      };
      plate.dataset.scene = scene;
      update();
      return spatial;
    },
    advance,
    rotate() {
      turn(0.42, 0);
    },
    zoom() {
      changeZoom(model.zoom >= 1.49 ? 1 : model.zoom + 0.25);
      return model.zoom;
    },
    get flat() {
      return flat;
    },
    get canDraw() {
      return Boolean(context);
    },
    selectFlat,
  };
}
