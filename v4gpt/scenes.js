import {
  TAU,
  addressEdges,
  addresses,
  clamp,
  gateState,
  knockEvents,
  lerp,
  lip,
  mixPoints,
  orbit,
  quarters,
  randomPoints,
  rotate,
  samples,
  smooth,
  spillVector,
  strand,
} from "./geometry.js";

const brass = "#f4c186";
const cream = "#f8dfac";
const copper = "#ed9772";
const cyan = "#8bd9dc";
const pale = "#bcc9ee";
const ink = "#40546c";
const stars = randomPoints(136);
const bowlColors = [
  "#122e3e",
  "#173b51",
  "#215471",
  "#326484",
  "#477792",
  "#6e94a0",
  "#526e85",
];
const soupColors = [
  "#8f492f",
  "#a45538",
  "#c17b45",
  "#de9659",
  "#b76b41",
  "#f0b374",
];
const strandColors = [cyan, copper, "#d7df9f", "#c4aef7"];

function gradient(stops) {
  const colors = stops.map((stop) =>
    stop.match(/[0-9a-f]{2}/g).map((part) => parseInt(part, 16)),
  );
  return samples(96, (u) => {
    const index = u * (colors.length - 1);
    const low = Math.floor(index);
    const blend = mixPoints(
      colors[low],
      colors[Math.min(low + 1, colors.length - 1)],
      index - low,
    );
    return (
      "#" +
      blend
        .map((value) => Math.round(value).toString(16).padStart(2, "0"))
        .join("")
    );
  });
}
const glazed = gradient(bowlColors);
const broth = gradient(soupColors);

function drawing(carrier) {
  const items = [];
  return {
    items,
    carrier,
    line(points, color, width = 0.8, alpha = 1, fill = "") {
      items.push({ points, color, width, alpha, fill });
    },
    dot(point, color, radius = 2, alpha = 1, halo = false) {
      items.push({ point, color, radius, alpha, halo });
    },
    text(value, point, color = pale, align = "left") {
      items.push({ point, value, color, align });
    },
  };
}

const ring = (r, y = 0) => samples(80, (u) => orbit(r, u * TAU, y));
const ellipse = (rx, ry, x = 0, y = 0) =>
  samples(80, (u) => [
    x + rx * Math.cos(u * TAU),
    y + ry * Math.sin(u * TAU),
    0,
  ]);
const segment = (a, b) => samples(80, (u) => mixPoints(a, b, u));
const string = (amplitude = 0, turns = 3, phase = 0) =>
  samples(80, (u) => [
    -140 + 280 * u,
    Math.sin(u * TAU * turns + phase) * amplitude * Math.sin(Math.PI * u),
    0,
  ]);

// Patch the glazed surface in depth order. The lip has one permanent chip.
function bowl(
  g,
  model,
  pose,
  soup,
  offset = [0, 0, 0],
  scale = 1,
  chipped = true,
) {
  const face = (point) =>
    rotate(point, 0, pose).map((v, k) => v * scale + offset[k]);
  const rim = (angle) => (chipped ? lip(angle) : orbit(105, angle, -31));
  const parts = [];
  const sections = model.flat ? 24 : 60;
  const shells = model.flat ? 4 : 7;
  const wall = (i, angle) => {
    const t = i / shells;
    const radius = 37 + 68 * Math.sin(t * Math.PI * 0.5) ** 0.85;
    const height = 58 - 89 * t;
    return i === shells ? rim(angle) : orbit(radius, angle, height);
  };
  const patch = (positions, color) => {
    const points = positions.map(face);
    const depth =
      points.reduce((sum, p) => sum + rotate(p, model.yaw, model.pitch)[2], 0) /
      points.length;
    parts.push({ points, color, depth });
  };
  for (let j = 0; j < sections; j++) {
    const angle = (TAU * j) / sections;
    const next = angle + TAU / sections;
    for (let i = 0; i < shells; i++) {
      const light = clamp(
        0.44 + 0.42 * Math.cos(angle + 2.3) + (0.12 * i) / shells,
      );
      const tone = Math.round(light * (glazed.length - 1));
      patch(
        [wall(i, angle), wall(i + 1, angle), wall(i + 1, next), wall(i, next)],
        glazed[tone],
      );
    }
    if (soup) {
      const bands = model.flat ? 2 : 4;
      for (let i = 0; i < bands; i++) {
        const r = i / bands;
        const inner = 99 * r;
        const outer = (99 * (i + 1)) / bands;
        const light = clamp(
          0.55 + (0.16 + 0.23 * r) * Math.cos(angle - 0.38) - 0.09 * r,
        );
        const tone = Math.round(light * (broth.length - 1));
        patch(
          [
            orbit(inner, angle, -25),
            orbit(outer, angle, -25),
            orbit(outer, next, -25),
            orbit(inner, next, -25),
          ],
          broth[tone],
        );
      }
    }
  }
  parts.sort((a, b) => a.depth - b.depth);
  for (const part of parts)
    g.line([...part.points, part.points[0]], part.color, 0.67, 1, part.color);

  for (const [radius, height, tone] of [
    [38, 58, "#99b5bc"],
    [82, 23, "#64859b"],
    [99, -11, "#86b5c6"],
  ]) {
    g.line(ring(radius, height).map(face), tone, 0.67, 0.48);
  }
  g.line(
    samples(100, (u) => face(rim(u * TAU))),
    "#edcf9d",
    2,
  );
  g.line(
    samples(100, (u) => face(lip(u * TAU, 102, -28.5))),
    "#9f735d",
    0.8,
  );
  const chip = face(lip(Math.PI * 0.32));
  if (chipped) g.dot(chip, cream, 2.4, 1, true);
  return { face, chip };
}

function soupLines(g, face, time) {
  for (let i = 0; i < 9; i++) {
    g.line(
      samples(90, (u) => {
        const a = u * TAU;
        const r =
          76 +
          12 * Math.sin(5 * a + time * 0.7 + i * 0.36) +
          7 * Math.cos(3 * a - i * 0.34);
        return face(orbit(r * (0.55 + i * 0.048), a + i * 0.07, -25.5));
      }),
      i % 2 ? cream : "#ffbb83",
      0.6,
      0.68,
    );
  }
  for (const [a, b, c] of stars.slice(0, 65)) {
    const point = orbit(88 * Math.sqrt(a), b * TAU + time * 0.05, -26);
    g.dot(face(point), cream, 0.7 + c * 0.9, 0.2 + 0.53 * c, c > 0.83);
  }
}

function knockMarks(g, model, outgoing, age, face) {
  const events = knockEvents(outgoing);
  const height = (side) => ((side === "near") !== outgoing ? -44 : 67);
  const front = outgoing ? -71 : 71;
  for (const [i, event] of events.entries()) {
    const y = height(event.side);
    const color = i < 3 ? copper : cyan;
    const x = (event.count - (i < 3 ? 2 : 1.5)) * 16;
    g.dot(face([x, y, front]), color, 2.3, age >= event.at ? 0.95 : 0.28, true);
    const since = age - event.at;
    if (!model.still && since >= 0 && since < 0.69) {
      const progress = since / 0.69;
      g.line(
        ring(12 + 102 * progress, y).map(face),
        color,
        1.2,
        0.9 * (1 - progress),
      );
    }
  }
  g.text(
    outgoing ? "3 OUT" : "2 BACK",
    face([outgoing ? -111 : -124, height("near"), 0]),
    outgoing ? copper : cyan,
  );
  g.text(
    outgoing ? "2 BACK" : "3 FROM BELOW",
    face([53, height("far") + (outgoing ? 0 : 4), -16]),
    outgoing ? cyan : copper,
  );
}

function breakfast(model) {
  const g = drawing(samples(80, (u) => lip(TAU * u)));
  const { face, chip } = bowl(g, model, 0, true);
  soupLines(g, face, model.time);
  knockMarks(g, model, false, model.age, face);
  g.text("CHIPPED RIM", [chip[0] + 19, chip[1] - 13, chip[2]], cream);
  return g;
}

function spill(model) {
  const direction = model.step || 1;
  const [dx, , dz] = spillVector(direction);
  const lean = -0.12 * Math.cos((TAU * (direction - 1)) / 8);
  const g = drawing(samples(80, (u) => lip(TAU * u)));
  const { face } = bowl(g, model, lean, true);
  soupLines(g, face, model.time);
  for (let i = 1; i <= 8; i++) {
    const [x, , z] = spillVector(i);
    const active = i === direction;
    g.line(
      [
        [x * 113, -25, z * 113],
        [x * 138, -25, z * 138],
      ],
      active ? brass : ink,
      active ? 1.6 : 0.8,
    );
    g.text(String(i), [x * 148, -25, z * 148], active ? cream : pale, "center");
  }
  const extent = model.still ? 1 : 0.7 + 0.3 * smooth(model.age * 2);
  for (let i = 0; i < 10; i++) {
    const d = 103 + i * 4.6 * extent;
    g.dot(
      [dx * d + 3 * Math.sin(i), -23 + i * i * 0.51, dz * d],
      brass,
      2.6 - i * 0.16,
      1,
      true,
    );
  }
  for (const x of [-124, 124]) {
    g.line(
      samples(64, (u) => [
        x + Math.cos(TAU * 5 * u) * 6,
        -60 - u * 21,
        Math.sin(u * TAU * 5) * 6,
      ]),
      cyan,
      0.8,
      0.8,
    );
  }
  return g;
}

function choir(model) {
  const gather = model.step ? smooth(model.age / 1.35) : 0;
  const g = drawing(string(4));
  for (let i = 0; i < 17; i++) {
    const angle = (i * TAU) / 17;
    const line = samples(82, (u) => {
      const r = (30 + 61 * Math.sin(Math.PI * u) ** 2) * (1 - 0.77 * gather);
      const twist = angle + 4.3 * u + model.time * 0.14;
      return [r * Math.cos(twist), 70 - 135 * u, r * Math.sin(twist)];
    });
    g.line(line, i % 3 ? copper : cream, 0.85, 0.67);
    g.dot(
      line[Math.floor((i * 13 + model.time * 7) % 82)],
      brass,
      2.1,
      0.76,
      true,
    );
  }
  g.line(
    [
      [-140, 0, 0],
      [140, 0, 0],
    ],
    cyan,
    1,
    0.66,
  );
  g.dot([0, 0, 0], cream, 4.7, 1, true);
  g.text("LOOSE PEG", [12, -16, 0], cream);
  return g;
}

const pluckPhases = ["Point", "Expansion", "Orbits", "Dispersal", "Closure"];
export function pluckPhase(model) {
  if (!model.step) return 0;
  if (model.still) return model.step;
  return Math.min(4, 1 + Math.floor(model.age / 1.42));
}

function pluck(model) {
  const phase = pluckPhase(model);
  const rise = model.still
    ? phase === 1
      ? 0.65
      : 1
    : smooth(model.age / 1.15);
  const fall = model.still ? 0 : 1 - smooth((model.age - 4.26) / 1.12);
  const extent = phase === 0 ? 0 : phase === 4 ? fall : rise;
  const elapsed = model.still ? phase * 1.42 : model.age;
  const g = drawing(string(4 + 24 * extent));
  for (let i = -2; i <= 2; i++) {
    const line = string((7 + 12 * extent) * i, 2 + Math.abs(i), -elapsed * 2);
    g.line(
      line.map(([x, y]) => [x, y + i * 15, i * 8]),
      i === 0 ? brass : ink,
      0.7,
      0.87,
    );
  }
  for (const [i, [r, a, d]] of stars.entries()) {
    const theta = a * TAU + elapsed * (0.08 / (r + 0.11)) + r * 5;
    const drift = phase === 3 ? smooth((elapsed - 2.84) / 1.42) : 0;
    const radius = extent * (16 + 116 * r + 17 * drift);
    const point = [
      radius * Math.cos(theta),
      radius * Math.sin(theta) * 0.55,
      (d - 0.5) * 76 * extent,
    ];
    if (extent > 0.01)
      g.dot(
        point,
        i % 5 ? brass : cyan,
        0.7 + d * 1.3,
        extent * (0.36 + 0.6 * d) * (1 - 0.55 * drift),
        d > 0.78,
      );
  }
  g.dot([0, 0, 0], cream, 3 + 9 * (1 - extent), 1, true);
  g.text(pluckPhases[phase].toUpperCase(), [11, 75, 0], cream, "center");
  return g;
}

function ocean(model) {
  const answered = model.step % 2;
  const g = drawing(string(answered ? 17 : 4));
  for (const [i, [r, a, d]] of stars.slice(0, 74).entries()) {
    const p = [(r - 0.5) * 309, (a - 0.5) * 176, (d - 0.5) * 98];
    if (Math.hypot(p[0] / 1.3, p[1]) > 50)
      g.dot(
        p,
        i % 7 ? "#7d99aa" : cyan,
        1.1 + 1.2 * d,
        0.34 + 0.43 * d,
        i % 7 === 0,
      );
  }
  for (let i = -4; i <= 4; i++) {
    const r = 51 * Math.cos(i * 0.27);
    g.line(ring(r, i * 11), cyan, 0.73, 0.61);
  }
  for (let i = 0; i < 9; i++) {
    const lon = (i * Math.PI) / 9 + model.time * 0.17;
    g.line(
      samples(80, (u) => {
        const a = TAU * u;
        return [
          51 * Math.sin(a) * Math.cos(lon),
          51 * Math.cos(a),
          51 * Math.sin(a) * Math.sin(lon),
        ];
      }),
      "#5893aa",
      0.75,
      0.72,
    );
  }
  const response = string(answered ? 23 : 3, answered ? 3.5 : 3, model.time);
  g.line(
    response.map(([x, y]) => [x, y + 71, 0]),
    answered ? copper : cyan,
    1.25,
  );
  g.dot([0, 0, 16], cyan, 6, 0.88, true);
  g.text(
    answered ? "VARIATION" : "INCOMING PHRASE",
    [-137, 95, 0],
    answered ? copper : cyan,
  );
  return g;
}

function copying(model) {
  const g = drawing(string(24, 2.2));
  const last = model.step;
  const rows = last === 0 ? 1 : last === 1 ? 2 : 3;
  for (let row = 0; row < rows; row++) {
    const generation = row === 2 ? last : row;
    const marks = strand(generation);
    const y = (row - (rows - 1) / 2) * 52;
    const points = marks.map((_, i) => [
      26 * (i - 5),
      y + 9 * Math.sin(i * 0.65 - row),
      13 * Math.cos(i * 0.65 - row),
    ]);
    g.line(points, cyan, 1.1, 0.92);
    for (const [i, value] of marks.entries()) {
      const p = points[i];
      const q = [p[0], y - (p[1] - y), -p[2]];
      if (row > 0) {
        g.line([p, q], strandColors[value], 1.05, i === 5 ? 0.95 : 0.51);
        g.dot(q, strandColors[value], 2.4, 0.93, i === 5);
      }
      g.dot(p, strandColors[value], i === 5 && row > 0 ? 4.4 : 3.4, 1, i === 5);
    }
    g.text(
      ["TEMPLATE", "COPIED", "INHERITED"][row],
      [-131, y - 18, 0],
      row ? cream : pale,
    );
  }
  return g;
}

function variation(model) {
  const g = drawing(string(7 + 9 * model.step, 2 + model.step));
  const branch = (a, theta, length, depth) => {
    const b = [
      a[0] + length * Math.sin(theta),
      a[1] - length * Math.cos(theta),
      a[2] + length * Math.sin(theta * 2) * 0.21,
    ];
    g.line([a, b], depth > 1 ? "#9bc2a1" : "#b0d8a9", depth * 0.36, 0.64);
    if (depth > 1) {
      branch(b, theta - 0.43, length * 0.73, depth - 1);
      branch(b, theta + 0.51, length * 0.71, depth - 1);
    } else g.dot(b, cream, 1.8, 0.83, true);
  };
  branch([-15, 61, 0], 0, 52, 5);
  g.line(
    string(32, 2).map(([x, y, z]) => [x, y + 48, z - 30]),
    ink,
    1.3,
  );
  g.line(
    string(9 + model.step * 4, 3 + model.step * 1.2, model.time).map(
      ([x, y]) => [x, y + 77, 10],
    ),
    brass,
    1.5,
  );
  g.text("INEZ · 25 W", [-132, 97, 0], cream);
  return g;
}

function squeezeTrace(u) {
  const middle = u - 0.58;
  return (
    36 *
      Math.sin(TAU * (18 * u + 11 * u * u)) *
      Math.exp(-75 * middle * middle) +
    4 * Math.sin(TAU * 13 * u)
  );
}

function trace(model) {
  const curve = samples(200, (u) => [lerp(-139, 139, u), squeezeTrace(u), 0]);
  const g = drawing(
    samples(80, (u) => [lerp(-139, 139, u), squeezeTrace(u), 0]),
  );
  const head = model.step ? (model.still ? 0.58 : clamp(model.age / 2.6)) : 0;
  for (let j = -3; j <= 3; j++)
    g.line(
      [
        [-145, j * 15, 0],
        [145, j * 15, 0],
      ],
      ink,
      0.7,
      0.63,
    );
  for (let j = -8; j <= 8; j++)
    g.line(
      [
        [j * 17, -52, 0],
        [j * 17, 52, 0],
      ],
      ink,
      0.7,
      0.63,
    );
  g.line(curve, cyan, 1.25);
  g.line(curve.slice(0, Math.floor(head * 200) + 1), cream, 1.7);
  const x = lerp(-139, 139, head);
  g.line(
    [
      [x, -54, 0],
      [x, 55, 0],
    ],
    cream,
    0.8,
  );
  g.dot([x, squeezeTrace(head), 0], brass, 3.5, 1, true);
  g.text("SQUEAK", [13, -58, 0], cream);
  g.text("SOURCE RECORDING", [-139, 75, 0], cyan);
  return g;
}

function sheetLines(g, model, gain = 1, squeezed = 0, heat = 0) {
  const n = 18;
  const point = (u, v) => {
    const t = model.time * 0.45 + model.step * 0.85;
    const z = 12 * Math.sin(u * Math.PI + t) * Math.cos(v * Math.PI);
    return [
      u * 120,
      v * 21 * (1 - squeezed) + (u * u - 0.58) * 13,
      z - v * 58 * (1 - squeezed),
    ];
  };
  for (let j = -n; j <= n; j++) {
    const v = j / n;
    g.line(
      samples(42, (u) => point(2 * u - 1, v)),
      j % 5 ? "#568ea3" : cyan,
      0.65,
      gain * 0.58,
    );
  }
  for (let j = -n; j <= n; j++) {
    const u = j / n;
    g.line(
      samples(28, (v) => point(u, 2 * v - 1)),
      j % 5 ? "#47788c" : pale,
      0.64,
      gain * 0.58,
    );
    if (j % 3 === 0) {
      const v = Math.sin(j * 5 + model.time * 0.71);
      g.dot(point(u, v), heat && j % 2 ? copper : cyan, 2.4, gain * 0.92, true);
    }
  }
}

function archive(model) {
  const amount = model.step ? smooth(model.age / 1.28) : 0.25;
  const g = drawing(
    samples(80, (u) => [
      lerp(-120, 120, u),
      14 * Math.sin(u * Math.PI),
      (u - 0.5) * 85,
    ]),
  );
  for (let i = 0; i < 22; i++) {
    const y = 116 * (i / 21 - 0.5) * (1 - amount);
    const z = (i / 21 - 0.5) * (16 + 115 * amount);
    const w = 88 + 32 * Math.sin(i * 2.6) ** 2;
    g.line(
      samples(95, (u) => [
        (u * 2 - 1) * w,
        y +
          (1 - amount) * 0.2 * squeezeTrace(clamp(u * 0.65 + (i % 8) * 0.035)),
        z,
      ]),
      i % 3 ? cyan : brass,
      0.8,
      0.39 + 0.47 * amount,
    );
  }
  if (amount > 0.6) sheetLines(g, model, smooth((amount - 0.6) / 0.4));
  return g;
}

function surface(model) {
  const g = drawing(ellipse(124, 24));
  sheetLines(g, model);
  const words = ["Inez", "pear", "river", "home"];
  g.text(words[model.step % words.length], [0, -60, 19], cream, "center");
  return g;
}

function erase(model) {
  const heat = model.step;
  const g = drawing(ellipse(124, 24));
  sheetLines(g, model, 0.8, 0, heat);
  for (let i = 0; i < 8 - heat; i++) {
    const x = (i - 3.5) * 26;
    g.line(
      [
        [x - 5, 42, 14],
        [x + 5, 42, 14],
        [x + 5, 52, 14],
        [x - 5, 52, 14],
        [x - 5, 42, 14],
      ],
      cyan,
      1.25,
      0.94,
      "#76b2b6",
    );
  }
  for (let i = 0; i < heat; i++) {
    g.line(
      ellipse(30 + i * 13, 12 + i * 3, 0, 64),
      copper,
      1.25,
      0.89 - 0.07 * i,
    );
    g.dot([(i - (heat - 1) / 2) * 15, 84, 0], brass, 2.7, 1, true);
  }
  g.text("SEA", [-132, 73, 0], heat ? copper : cyan);
  return g;
}

function trench(model) {
  const squeeze = model.step ? smooth(model.age / 1.2) : 0.27;
  const g = drawing(segment([-134, 0, 0], [134, 0, 0]));
  for (let i = 0; i < 15; i++) {
    g.line(
      samples(56, (u) => {
        const x = lerp(-142, 142, u);
        const y = -45 + 48 * Math.exp(-26 * (u - 0.52) ** 2) + i * 7.3;
        return [x, y, -75 + 10 * i];
      }),
      i % 5 === 0 ? cyan : ink,
      0.76,
      0.66,
    );
  }
  sheetLines(g, model, 0.78 - 0.52 * squeeze, squeeze);
  g.line(
    [
      [-138, 3, 0],
      [138, 3, 0],
    ],
    cyan,
    2.1,
  );
  g.dot([70 * Math.sin(model.time * 1.5), 3, 0], cream, 4.2, 0.94, true);
  g.text("COLD TRENCH", [54, 61, 32], cyan);
  return g;
}

function gates(model) {
  const g = drawing(segment([-136, 0, 0], [136, 0, 0]));
  const values = gateState(model.step);
  for (const [i, [key, value]] of Object.entries(values).entries()) {
    const y = 46 * (i - 1);
    g.line(
      [
        [-117, y, 0],
        [132, y, 0],
      ],
      i === 1 ? "#7895c3" : ink,
      1,
    );
    g.text(key.toUpperCase(), [-136, y - 12, 0], pale);
    g.dot([110, y, 0], value ? brass : "#415777", 6, 1, !!value);
    g.text(String(value), [127, y + 3, 0], value ? cream : pale);
  }
  const columns = [
    [-60, -46, 0],
    [6, 0, 46],
    [69, -46, 0],
  ];
  for (const [i, [x, top, bottom]] of columns.entries()) {
    const active = model.step === i + 1;
    const color = active ? cream : cyan;
    g.line(
      [
        [x, top, 0],
        [x, bottom, 0],
      ],
      color,
      active ? 1.8 : 0.8,
      active ? 1 : 0.58,
    );
    g.dot([x, top, 0], color, 2.2, 0.95, active);
    g.line(ellipse(7, 7, x, bottom), color, 1);
    g.line(
      [
        [x, bottom - 4, 0],
        [x, bottom + 4, 0],
      ],
      color,
      0.7,
    );
    g.line(
      [
        [x - 4, bottom, 0],
        [x + 4, bottom, 0],
      ],
      color,
      0.7,
    );
  }
  return g;
}

function tick(model) {
  const g = drawing(segment([-136, 0, 0], [136, 0, 0]));
  const sent = model.step
    ? model.still
      ? model.step / 4
      : clamp(model.age / 2.8)
    : 0;
  g.line(
    [
      [-137, 0, 0],
      [137, 0, 0],
    ],
    pale,
    1.7,
  );
  for (let i = 0; i <= 12; i++) {
    const x = -132 + 22 * i;
    const arrived = model.step > 0 && i / 12 <= sent;
    g.line(
      [
        [x, -8, 0],
        [x, arrived ? -42 : 10, 0],
      ],
      arrived ? brass : ink,
      1,
    );
    g.dot([x, 0, 0], arrived ? cream : cyan, 2.9, arrived ? 1 : 0.5, arrived);
  }
  if (model.step) g.dot([-132 + 264 * sent, 0, 0], cream, 6, 1, true);
  g.text("CLOCK SENDS", [-132, 41, 0], pale);
  g.text(
    sent === 1 ? "NOW" : "WAITING",
    [132, 41, 0],
    sent === 1 ? cream : pale,
    "right",
  );
  return g;
}

function divided(model) {
  const depth = model.step;
  const g = drawing(segment([-136, 0, 0], [136, 0, 0]));
  for (let j = 0; j <= depth; j++) {
    const y = -70 + j * 17;
    g.line(
      [
        [-134, y, 0],
        [134, y, 0],
      ],
      ink,
      0.62,
      0.92,
    );
    for (const [a, b] of quarters(j)) {
      g.line(
        [
          [268 * a - 134, y, 0],
          [268 * b - 134, y, 0],
        ],
        j === depth ? brass : pale,
        j === depth ? 3.4 : 2.35,
      );
    }
  }
  const intervals = quarters(depth);
  for (const [a, b] of intervals) {
    const x = (268 * (a + b)) / 2 - 134;
    const left = 268 * a - 134;
    const right = 268 * b - 134;
    const top = -60 + depth * 17;
    g.line(
      [
        [left, top, 0],
        [right, top, 0],
        [right, 65, 0],
        [left, 65, 0],
        [left, top, 0],
      ],
      cyan,
      0.5,
      0.24,
      "#307e97",
    );
    g.line(
      [
        [x, top, 0],
        [x, 65, 0],
      ],
      cyan,
      0.94,
      0.8,
    );
    g.dot([x, 65, 0], cream, 1.9, 0.98, true);
  }
  g.text("TIME", [-134, -90, 0], pale);
  g.text("SPACE × SURVIVING INSTANTS", [-134, 91, 0], cyan);
  return g;
}

function record(model) {
  const swapped = model.step % 2 === 1;
  const g = drawing(ellipse(116, 47));
  const events = knockEvents(false);
  for (let i = 0; i < 2; i++) {
    const y = i === 0 ? -34 : 34;
    g.line(
      [
        [-138, y, 0],
        [138, y, 0],
      ],
      ink,
      1.1,
    );
    g.text(
      (i === 0) === swapped ? "OTHER FACE" : "THIS FACE",
      [-137, y - 34, 0],
      pale,
    );
    for (const [j, e] of events.entries()) {
      const x = lerp(-118, 124, e.at / 2.55);
      const pulse = samples(14, (u) => [
        x + (u - 0.5) * 22,
        y - 23 * Math.sin(Math.PI * u) ** 6,
        0,
      ]);
      g.line(pulse, j < 3 ? copper : cyan, 1.7);
      g.dot([x, y - 23, 0], j < 3 ? copper : cyan, 2.1, 1, true);
    }
  }
  return g;
}

function address(model) {
  const shown = model.step || 1;
  const g = drawing(ellipse(107, 43));
  const vertexCount = 2 ** shown;
  const center = mixPoints(addresses[0], addresses[vertexCount - 1], 0.5);
  const nodes = addresses
    .slice(0, vertexCount)
    .map((point) => point.map((value, i) => 0.86 * (value - center[i])));
  for (const edge of addressEdges) {
    if (edge.to >= vertexCount) continue;
    const current = edge.bit === shown - 1;
    g.line(
      [nodes[edge.from], nodes[edge.to]],
      current ? brass : cyan,
      current ? 0.94 : 0.57,
      shown < 5 ? 0.81 : current ? 0.56 : 0.31,
    );
  }
  for (let i = 0; i < vertexCount; i++) {
    g.dot(
      nodes[i],
      i === 0 ? cream : pale,
      i === 0 ? 3.7 : 1.08,
      i === 0 ? 1 : 0.56,
      i === 0,
    );
  }
  for (let i = 0; i < 8; i++) {
    const x = 17 * (-3.5 + i);
    g.dot(
      [x, 87, 0],
      i < shown ? brass : ink,
      i === shown - 1 ? 3.7 : 2.6,
      1,
      i === shown - 1,
    );
  }
  return g;
}

function finale(model) {
  const cross = model.step ? smooth(model.age / 1.15) : 0;
  const set = model.step ? smooth((model.age - 3.37) / 0.95) : 0;
  const pose = Math.PI * cross;
  const left = [-49 * set, 3 * set, 0];
  const g = drawing(samples(80, (u) => rotate(lip(u * TAU), 0, pose)));
  const inside = Math.cos(pose) > 0.38;
  const { face, chip } = bowl(g, model, pose, inside, left, 1 - 0.24 * set);
  if (inside) soupLines(g, face, model.time);
  if (cross > 0.91) knockMarks(g, model, true, model.age - 1.05, face);
  if (set > 0.03)
    bowl(g, model, pose, false, [100, 10, -13], 0.54 * smooth(set), false);
  g.text("SAME CHIP", [chip[0] + 15, chip[1] - 12, chip[2]], cream);
  return g;
}

const exhibits = {
  breakfast,
  spill,
  choir,
  pluck,
  ocean,
  copy: copying,
  variation,
  trace,
  archive,
  surface,
  erase,
  trench,
  gates,
  tick,
  quarters: divided,
  record,
  address,
  finale,
};

export function drawExhibit(model) {
  return exhibits[model.scene](model);
}

export const motionLimits = {
  breakfast: 2.96,
  spill: 1,
  choir: 1.45,
  pluck: 5.68,
  ocean: 1,
  copy: 1,
  variation: 1,
  trace: 2.7,
  archive: 1.4,
  surface: 1,
  erase: 1,
  trench: 1.25,
  gates: 1,
  tick: 2.85,
  quarters: 1,
  record: 0.45,
  address: 1,
  finale: 4.4,
};

export function nextStep(model) {
  const max = {
    breakfast: 1,
    spill: 8,
    choir: 1,
    pluck: model.still ? 4 : 1,
    ocean: 1,
    copy: 3,
    variation: 4,
    trace: 1,
    archive: 1,
    surface: 3,
    erase: 8,
    trench: 1,
    gates: 3,
    tick: model.still ? 4 : 1,
    quarters: 4,
    record: 1,
    address: 8,
    finale: 1,
  }[model.scene];
  if (
    ["breakfast", "choir", "archive", "trench", "trace", "finale"].includes(
      model.scene,
    )
  )
    return 1;
  if (["spill", "address"].includes(model.scene))
    return model.step < max ? model.step + 1 : 1;
  return model.step < max ? model.step + 1 : 0;
}

export function describe(model) {
  const { scene, step } = model;
  switch (scene) {
    case "breakfast":
      return [
        "3 below · 2 back",
        "Coral marks the knocks underneath. Blue marks Orra’s reply.",
      ];
    case "spill":
      return [
        `Axis ${step || 1} of 8`,
        "Each spill follows a different direction. The small coils mark two curled axes.",
      ];
    case "choir":
      return step
        ? [
            "1 Ear",
            "The voices gather at a single peg. Its vibration sustains the Ear.",
          ]
        : [
            "17 voices",
            "Hear what happens when the choir combines its voices.",
          ];
    case "pluck":
      return [
        pluckPhases[pluckPhase(model)],
        [
          "The singularity rests against the string.",
          "The pluck opens a hot, expanding universe.",
          "The lights settle into orbits as the note rings.",
          "Heat spreads and the old distinctions fade.",
          "The Ear draws the cooled universe back to a point.",
        ][pluckPhase(model)],
      ];
    case "ocean":
      return step
        ? [
            "A variation",
            "The living world sends back a phrase with a different shape.",
          ]
        : [
            "The first phrase",
            "Amid the unvisited worlds, one ocean can answer.",
          ];
    case "copy":
      return step
        ? [`Copy ${step}`, "The changed sixth symbol survives further copying."]
        : [
            "Template",
            "The first copy changes one symbol. Later copies can inherit it.",
          ];
    case "variation":
      return [
        `Variation ${step + 1}`,
        "Inez can try another tune within a single life.",
      ];
    case "trace":
      return [
        "Sound survives",
        "The trace holds the squeak’s timing and pitch. Its joke is missing.",
      ];
    case "archive":
      return step
        ? [
            "A learned sheet",
            "Patterns from many incomplete records give Hem her start.",
          ]
        : [
            "Many partial records",
            "One human lifetime is too short to read this archive.",
          ];
    case "surface":
      return [
        `Arrangement ${step + 1}`,
        "Hem’s state changes across the two directions of the sheet.",
      ];
    case "erase":
      return [
        `Heat +${step} · ${8 - step} bits left`,
        "The exhibit adds one unit of heat for each bit erased.",
      ];
    case "trench":
      return step
        ? [
            "A filament",
            "The sheet recedes. A line carries the thought through the cold trench.",
          ]
        : [
            "The cold trench",
            "The Hems follow the sea down to a colder place to compute.",
          ];
    case "gates": {
      const { scratch, output } = gateState(step);
      return [
        `Scratch ${scratch} · Answer ${output}`,
        [
          "Input is ready. Run the first gate to write to scratch.",
          "The first gate writes the temporary state.",
          "The second gate records the answer.",
          "Reversing the first gate clears scratch. The answer stays.",
        ][step],
      ];
    }
    case "tick":
      return [
        step ? "Arrival takes time" : "No tick sent",
        "A thinker near the source hears the clock before a thinker at the far end.",
      ];
    case "quarters":
      return [
        `${quarters(step).length} ${step ? "intervals" : "interval"} · step ${step}`,
        "Each step keeps two quarter-length pieces. Time tends to dimension ½.",
      ];
    case "record":
      return [
        "3 · 2, source unknown",
        "The same trace can belong to either face of the bowl.",
      ];
    case "address":
      return [
        `${step || 1} of 8 axes · ${2 ** (step || 1)} addresses`,
        "Each new family of edges changes one coordinate at a time.",
      ];
    case "finale":
      if (!step)
        return [
          "The far face",
          "Cross to the other side of the bowl and follow the knocks.",
        ];
      if (model.age < 3.4)
        return ["The bowl turns", "Follow three knocks out and two back."];
      return [
        "3 out · 2 back",
        "The same hand sends and answers. Orra sets a second bowl.",
      ];
  }
}
