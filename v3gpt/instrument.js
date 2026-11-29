import { sky } from "./sky.js";
import {
  drawConstellation,
  inlet,
  lastTurnSeconds,
  position,
  receiptPosition,
} from "./constellation.js";
// Orthographic drawing of the same engraved wheel in each deposition.
const tau = 2 * Math.PI,
  cos = Math.cos,
  sin = Math.sin;
export function instrument(canvas, diagram, onRead) {
  const ctx = canvas.getContext("2d"),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  let stage = 0,
    passage = 0,
    angle = 0,
    scale = 1,
    tilt = 0,
    flat = !ctx,
    phase = 0,
    inscription = "",
    receiptAge = null,
    startPhase = 0,
    signal = 1,
    drift = 0,
    anim = 0,
    oldStage = 0,
    mix = 1,
    last = 0,
    viewX = 0;
  const pointers = new Map();
  let distance = 0,
    moved = false;
  function project(x, y, z = 0) {
    const a = angle - 0.31,
      b = 0.83 + tilt + drift,
      u = x * cos(a) - y * sin(a),
      v = x * sin(a) + y * cos(a);
    return [
      u * cos(-0.23) - (v * cos(b) - z * sin(b)) * sin(-0.23),
      u * sin(-0.23) + (v * cos(b) - z * sin(b)) * cos(-0.23),
    ];
  }
  function path(points, color, width = 1, fill, closed = false) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (closed) ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  function arc(r, z, lo, hi) {
    return samples(Math.ceil((110 * Math.abs(hi - lo)) / tau) + 1, (t) =>
      project(r * cos(lo + t * (hi - lo)), r * sin(lo + t * (hi - lo)), z),
    );
  }
  function band(r, s, z, lo, hi, color, edge) {
    path([...arc(r, z, lo, hi), ...arc(s, z, hi, lo)], edge, 0.55, color, true);
  }
  function lattice(dim, t) {
    let n = 2 ** dim,
      pts = Array.from({ length: n }, (_, i) => {
        let [x, y, z, w] = [0, 1, 2, 3].map((bit) => ((i >> bit) & 1 ? 1 : -1));
        if (dim === 4) {
          const q = x * cos(t) - w * sin(t);
          w = x * sin(t) + w * cos(t);
          x = q;
        }
        const f = dim === 4 ? 48 / (2.2 - 0.58 * w) : 45;
        return project(f * x, f * y, 30 + f * z);
      });
    for (let i = 0; i < n; i++)
      for (let b = 0; b < dim; b++)
        if (!((i >> b) & 1)) path([pts[i], pts[i | (1 << b)]], "#83d6cc", 1.15);
  }
  function core(s, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (s === 4) {
      for (const side of [-1, 1]) {
        const a = side === 1 ? angle : 0;
        const face = (z) =>
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
            [-1, -1],
          ].map(([x, y]) => [
            side * 53 + 30 * x * cos(a) + z * sin(a),
            y * 30 - 22 + z * 0.33 * sin(a),
          ]);
        const f = face(0),
          g = face(39);
        path(g, "#7accbf", 1.5, "#183632");
        path(f, "#e7bc7a", 1.7, "#41392c");
        for (let k = 0; k < 4; k++) path([f[k], g[k]], "#d8ad75", 1);
      }
    } else {
      ctx.save();
      // The engraved rose recedes as the later witnesses take the stand.
      ctx.globalAlpha *= s < 2 ? 1 : 0.3;
      const petalCount = s === 1 ? 7 : 5;
      for (let p = 0; p < petalCount; p++) {
        const a = (tau * p) / petalCount;
        function petal(u, v) {
          let r = 13 + 104 * u,
            spread = 34 * sin(Math.PI * u) ** 0.7 * v;
          return project(
            r * cos(a) - spread * sin(a),
            r * sin(a) + spread * cos(a),
            15 +
              (46 + 10 * sin(phase + a)) *
                sin(Math.PI * u) *
                (0.88 - 0.52 * v * v) +
              8 * u,
          );
        }
        const boundary = [
          ...samples(60, (u) => petal(u, -1)),
          ...samples(60, (u) => petal(1 - u, 1)),
        ];
        path(boundary, "#e4a492", 0.85, "rgba(185,91,78,.23)", true);
        for (let i = -12; i <= 12; i++)
          path(
            samples(48, (u) => petal(u, i / 12)),
            i % 4 ? "rgba(232,137,111,.58)" : "#f0ab8f",
            i % 4 ? 0.48 : 0.78,
          );
        for (let i = 1; i < 22; i++)
          path(
            samples(24, (v) => petal(i / 23, 2 * v - 1)),
            "rgba(220,135,110,.48)",
            0.48,
          );
      }
      ctx.restore();
      // Meridians spring above and below the engraved equator.
      for (let k = 0; k < 13; k++)
        path(
          samples(96, (t) => {
            let a = t * tau,
              b = (k * Math.PI) / 13 + 0.22;
            return project(
              111 * cos(a) * cos(b),
              111 * cos(a) * sin(b),
              67 * sin(a) + 15,
            );
          }),
          "rgba(113,203,193,.52)",
          0.62,
        );
      for (let k = -3; k <= 3; k++) {
        let h = k / 4,
          r = 111 * Math.sqrt(1 - h * h);
        path(arc(r, 15 + h * 67, 0, tau), "rgba(131,207,196,.46)", 0.65);
      }
      if (s >= 2) {
        lattice(s >= 5 ? 4 : 3, phase + angle);
        if (s === 3) {
          ctx.scale(0.59, 0.59);
          lattice(3, 0);
        }
      }
    }
    ctx.restore();
  }
  function render() {
    canvas.hidden = flat;
    diagram.hidden = !flat;
    if (flat) {
      const square = (x, turn) => {
        const half = 22 * Math.cos(turn),
          offset = 19 * Math.sin(turn),
          lift = offset * 0.33;
        const corners = [
          [-half, -22],
          [half, -22],
          [half, 22],
          [-half, 22],
        ].map(([dx, dy]) => [x + dx, 92 + dy]);
        const face = (dx, dy) =>
          "M" +
          corners.map(([u, v]) => u + dx + "," + (v + dy)).join("L") +
          "Z";
        const edges = corners
          .map(([u, v]) => "M" + u + "," + v + "l" + offset + "," + lift)
          .join("");
        return '<path d="' + face(0, 0) + face(offset, lift) + edges + '"/>';
      };
      const lines = Array.from({ length: 48 }, (_, i) => {
        const [x, y] = project(
          ...(receiptAge === null
            ? position(stage, i, 0)
            : receiptPosition(i, 0, lastTurnSeconds)),
        );
        return [128 + x * 0.57, 99 + y * 0.57].join(",");
      })
        .slice(receiptAge === null ? 0 : 1)
        .join(" ");
      const [ix, iy] = project(...inlet);
      const dash = stage === 7 && passage === 2 ? "none" : "445 14";
      diagram.innerHTML =
        '<svg viewBox="0 0 256 190" aria-label="Simplified instrument diagram"><g transform="translate(128 95) scale(' +
        scale +
        ') translate(-128 -95)" fill="none" stroke="#c6a366"><circle cx="128" cy="95" r="73" stroke-dasharray="' +
        dash +
        '" transform="rotate(' +
        angle * 57 +
        ' 128 95)"/><circle cx="128" cy="95" r="66"/>' +
        (stage === 4
          ? square(95, 0) + square(161, angle)
          : '<polyline points="' +
            lines +
            '" stroke="#de9583"/>' +
            (stage >= 2
              ? '<g stroke="#7ac9c4" transform="rotate(' +
                angle * 57 +
                ' 128 95)"><rect x="94" y="61" width="68" height="68"/><rect x="109" y="76" width="38" height="38"/><path d="m94 61 15 15m53 -15 -15 15m15 53 -15 -15m-53 15 15 -15"/></g>'
              : "")) +
        (stage === 7 && passage === 1
          ? '<rect x="207" y="77" width="6" height="13" fill="#d8b677"/>'
          : "") +
        (stage === 7
          ? '<circle aria-label="Inlet" cx="' +
            (128 + ix * 0.57) +
            '" cy="' +
            (99 + iy * 0.57) +
            '" r="4" stroke="#8cd6de" fill="' +
            (receiptAge === null ? "none" : "#ffad52") +
            '"/>'
          : "") +
        "</g></svg>";
      return;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = "#111c1e";
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(
      w * 0.51,
      h * 0.46,
      0,
      w * 0.51,
      h * 0.46,
      w * 0.59,
    );
    glow.addColorStop(0, "#263736");
    glow.addColorStop(1, "#0d171a");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    const blend = mix * mix * (3 - 2 * mix);
    const skyWidth = w * 1.15,
      skyHeight = h * 1.15;
    const skyX = (w - skyWidth) * 0.5 + w * 0.025 * sin(phase * 0.5);
    const skyY = (h - skyHeight) * 0.5 + h * 0.02 * cos(phase * 0.4);
    ctx.save();
    if (blend < 1)
      ctx.drawImage(sky(oldStage), skyX, skyY, skyWidth, skyHeight);
    ctx.globalAlpha = blend;
    ctx.drawImage(sky(stage), skyX, skyY, skyWidth, skyHeight);
    ctx.restore();
    // A manuscript sits behind the moving instrument, like the verses in v4.
    ctx.save();
    ctx.translate(w * 0.05, h * 0.18);
    ctx.fillStyle = "rgba(224,200,150,.43)";
    ctx.font =
      "italic " +
      Math.max(17, Math.min(28, w * 0.046)) +
      "px Instrument, Georgia, serif";
    let line = "",
      row = 0;
    const words = inscription.split(/\s+/);
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > w * 0.88) {
        ctx.fillText(line, 0, row++ * h * 0.105);
        line = word;
      } else line = next;
    }
    ctx.fillText(line, 0, row * h * 0.105);
    ctx.restore();
    for (let x = 12; x < w; x += 24)
      path(
        [
          [x, 0],
          [x, h],
        ],
        "#c1e0cc0c",
        0.6,
      );
    for (let y = 10; y < h; y += 24)
      path(
        [
          [0, y],
          [w, y],
        ],
        "#c1e0cc0c",
        0.6,
      );
    let seed = 8;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < 280; i++) {
      let x = rand() * w,
        y = rand() * h,
        r = rand();
      ctx.fillStyle = "rgba(221,221,195," + (0.1 + r * 0.48) + ")";
      ctx.fillRect(x, y, r * 1.5 + 0.3, r * 1.5 + 0.3);
      if (i % 57 === 0) {
        path(
          [
            [x - 3, y],
            [x + 3, y],
          ],
          "#aebba889",
          0.55,
        );
        path(
          [
            [x, y - 3],
            [x, y + 3],
          ],
          "#aebba889",
          0.55,
        );
      }
    }
    ctx.translate(w * 0.5 + viewX, h * 0.52);
    const f =
      Math.min(w / 404, h / 280) * scale * (1 - 0.19 * sin(Math.PI * blend));
    ctx.scale(f, f);
    const gap = 0.105,
      missingTooth = -tau / 12,
      start = missingTooth + gap,
      end = tau + missingTooth - gap;
    const gold = ctx.createLinearGradient(-140, -110, 150, 125);
    [
      [0, "#4e4736"],
      [0.2, "#b89a61"],
      [0.37, "#dfc68b"],
      [0.53, "#766540"],
      [0.77, "#ba9760"],
      [1, "#524b37"],
    ].forEach(([n, c]) => gold.addColorStop(n, c));
    for (let z = -14; z < 0; z += 2)
      path(arc(151, z, start, end), z % 4 ? "#827347" : "#4f4837", 2);
    band(151, 128, 0, start, end, gold, "#ecd19b");
    band(148, 146, 0.1, start, end, "#675a3f");
    band(133, 129, 0.2, start, end, "#494638", "#d4bd87");
    for (let k = 0; k < 240; k++) {
      let a = (k * tau) / 240;
      if (
        Math.abs(Math.atan2(sin(a - missingTooth), cos(a - missingTooth))) < gap
      )
        continue;
      let r = k % 10 === 0 ? 136 : k % 5 === 0 ? 139 : 143;
      path(
        [project(r * cos(a), r * sin(a)), project(146 * cos(a), 146 * sin(a))],
        "#38382d",
        k % 5 ? 0.6 : 1.1,
      );
    }
    for (let k = 0; k < 24; k++) {
      let a = (k * tau) / 24;
      if (
        Math.abs(Math.atan2(sin(a - missingTooth), cos(a - missingTooth))) <
        0.15
      )
        continue;
      band(157, 150, -3, a - 0.055, a + 0.055, gold, "#bba776");
      const [x, y] = project(137 * cos(a), 137 * sin(a));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + angle + 1);
      ctx.scale(1, 0.78);
      ctx.fillStyle = "#342f25";
      ctx.font = "4px monospace";
      ctx.fillText(String(k * 15).padStart(3, "0"), -4, 0);
      ctx.restore();
    }
    for (let k = 0; k < 6; k++) {
      let a = (k * tau) / 6;
      band(129, 87, -3, a - 0.035, a + 0.035, gold, "#b19764");
    }
    band(115, 110, 1, 0, tau, gold, "#c4b27b");
    for (let r of [91, 96, 103, 119, 123, 160])
      path(arc(r, -1, 0, tau), r === 160 ? "#8d80555c" : "#b7a47199", 0.65);
    core(oldStage, 1 - blend);
    core(stage, blend);
    if (stage === 7) {
      const [x, y] = project(...inlet);
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, tau);
      ctx.strokeStyle = "#92cecf";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = "#c6dddd";
      ctx.font = "6px monospace";
      ctx.fillText("INLET", x + 8, y);
    }
    drawConstellation(
      ctx,
      project,
      oldStage,
      stage,
      blend,
      phase,
      signal,
      receiptAge,
      startPhase,
    );
    if (signal < 1) {
      ctx.save();
      ctx.globalAlpha = 0.65 * (1 - signal);
      ctx.setLineDash([2, 4]);
      path(arc(12 + signal * 141, 2, 0, tau), "#f1cf8d", 1);
      ctx.restore();
    }
    // Arch above the dial, with rivets at the ends.
    function arch(r) {
      return samples(100, (t) => {
        let a = t * Math.PI;
        return project(
          r * cos(a) * 0.89,
          r * cos(a) * 0.46,
          r * 0.72 * sin(a) - 1,
        );
      });
    }
    path([...arch(137), ...arch(133).reverse()], "#c6b080", 0.7, gold, true);
    for (let a of [0, Math.PI]) {
      let [x, y] = project(135 * cos(a) * 0.89, 135 * cos(a) * 0.46);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, tau);
      ctx.fillStyle = "#dbbf83";
      ctx.fill();
    }
    const [x, y] = project(150 * cos(missingTooth), 150 * sin(missingTooth));
    path(
      [
        [x, y],
        [x + 13, y - 18],
        [x + 36, y - 18],
      ],
      "#d4b67b",
      0.7,
    );
    ctx.fillStyle = "#deca9b";
    ctx.font = "5.8px monospace";
    ctx.fillText(
      stage === 7 && passage === 2 ? "RECEIVED" : "OPEN",
      x + 15,
      y - 22,
    );
    if (stage === 7 && passage === 1) {
      ctx.save();
      ctx.translate(10, -10);
      band(157, 130, 1, start - 2 * gap, start, gold, "#f1d8a9");
      ctx.restore();
    }
    if (stage === 7 && passage === 2)
      band(157, 130, 1, start - 2 * gap, start, gold, "#f1d8a9");
  }
  function frame(now) {
    anim = 0;
    if (now - last < 40) {
      anim = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min((now - last) / 1000, 0.06);
    last = now;
    if (receiptAge !== null)
      receiptAge = Math.min(lastTurnSeconds, receiptAge + dt);
    signal = Math.min(1, signal + dt / 2.2);
    if (mix < 1) mix = Math.min(1, mix + dt / 1.8);
    if (!pointers.size) phase += dt * 0.44;
    // Keep the disputed outlines face-on until the reader turns the exhibit.
    drift = stage === 4 ? 0 : 0.045 * sin(phase * 1.8);
    render();
    if (!document.hidden && !motion.matches && !flat && canvas.clientWidth)
      anim = requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(anim);
    anim = 0;
    render();
    if (!flat && !motion.matches && !document.hidden && canvas.clientWidth)
      anim = requestAnimationFrame(frame);
  }
  function rotate(delta = 0.5) {
    angle += delta;
    update();
  }
  function zoom(z) {
    scale = Math.min(1.8, Math.max(0.8, z));
    update();
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) moved = false;
    else {
      moved = true;
      distance = span();
    }
  };
  function span() {
    const [a, b] = pointers.values();
    return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  canvas.onpointermove = (e) => {
    let p = pointers.get(e.pointerId);
    if (!p) return;
    let dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      let s = span();
      zoom((scale * s) / distance);
      distance = s;
    } else {
      tilt = Math.max(-0.32, Math.min(0.32, tilt + dy * 0.006));
      rotate(dx * 0.013);
    }
  };
  canvas.onpointerup = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const pinch = distance > 0;
    pointers.delete(e.pointerId);
    if (!pointers.size) {
      onRead(pinch ? "zoom" : moved ? "rotate" : "inspect");
      distance = 0;
    }
  };
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    distance = 0;
  };
  diagram.onclick = () => onRead("inspect");
  new ResizeObserver(update).observe(canvas.parentNode);
  motion.onchange = () => {
    signal = 1;
    drift = 0;
    if (motion.matches && receiptAge !== null) receiptAge = lastTurnSeconds;
    mix = 1;
    update();
  };
  document.addEventListener("visibilitychange", update);
  return {
    get turned() {
      return Math.abs(sin(angle)) > 0.1;
    },
    set(s, p, text) {
      inscription = text;
      signal = 1;
      if (stage !== s) {
        oldStage = stage;
        drift = 0;
        mix = motion.matches ? 1 : 0;
        angle = 0;
        tilt = 0;
        scale = 1;
      }
      if (s === 4 && (stage !== s || passage !== p)) {
        if (p === 0) angle = 0;
        else if (Math.abs(sin(angle)) < 0.3) angle = 0.72;
      }
      if (s === 7 && p === 2) {
        startPhase = phase;
        receiptAge = motion.matches || flat ? lastTurnSeconds : 0;
      } else receiptAge = null;
      stage = s;
      passage = p;
      update();
    },
    signal() {
      if (!motion.matches && !flat && stage !== 4 && receiptAge === null) {
        signal = 0;
        update();
      }
    },
    rotate,
    zoom() {
      zoom(scale >= 1.55 ? 1 : scale + 0.35);
    },
    flat() {
      flat = ctx ? !flat : true;
      if (flat && receiptAge !== null) receiptAge = lastTurnSeconds;
      update();
      return flat;
    },
    get flatView() {
      return flat;
    },
    parallax(g) {
      viewX = motion.matches ? 0 : Math.max(-5, Math.min(5, g * 0.16));
      update();
    },
    get scale() {
      return scale;
    },
  };
}
