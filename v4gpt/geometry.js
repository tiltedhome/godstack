export const TAU = Math.PI * 2;
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const lerp = (a, b, n) => a + (b - a) * n;
export const smooth = (n) => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};

export function samples(count, point) {
  return Array.from({ length: count + 1 }, (_, i) => point(i / count, i));
}

export function mixPoints(a, b, n) {
  return a.map((value, i) => lerp(value, b[i], n));
}

export function rotate([x, y, z = 0], yaw, pitch) {
  const u = x * Math.cos(yaw) + z * Math.sin(yaw);
  const v = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [
    u,
    y * Math.cos(pitch) - v * Math.sin(pitch),
    y * Math.sin(pitch) + v * Math.cos(pitch),
  ];
}

export function orbit(radius, angle, height = 0) {
  return [radius * Math.cos(angle), height, radius * Math.sin(angle)];
}

export function randomPoints(count, seed = 23) {
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, () => [random(), random(), random()]);
}

// The one bowl's coordinates are also used on the opposite face in the last exhibit.
const notchAngle = Math.PI * 0.32;
export function lip(angle, radius = 105, height = -31) {
  const delta = Math.atan2(
    Math.sin(angle - notchAngle),
    Math.cos(angle - notchAngle),
  );
  const chip = radius > 99 ? Math.max(0, 1 - Math.abs(delta) / 0.1) : 0;
  return orbit(radius - chip * 2.8, angle, height + chip * 5.8);
}

export function knockEvents(outgoing) {
  const sides = outgoing ? ["near", "far"] : ["far", "near"];
  return [0.14, 0.56, 0.98, 1.87, 2.29].map((at, i) => ({
    at,
    count: i < 3 ? i + 1 : i - 2,
    side: sides[i < 3 ? 0 : 1],
  }));
}

export function spillVector(direction) {
  const a = (TAU * (direction - 1)) / 8;
  return [Math.cos(a), 0, Math.sin(a)];
}

export function strand(generation) {
  const marks = [0, 1, 2, 3, 2, 1, 0, 2, 3, 1, 2];
  if (generation > 0) marks[5] = 3;
  return marks;
}

// XOR into scratch, XOR the result into output, then undo the first operation.
export function gateState(step) {
  return {
    input: 1,
    scratch: step === 1 || step === 2 ? 1 : 0,
    output: step >= 2 ? 1 : 0,
  };
}

export function quarters(depth) {
  let intervals = [[0, 1]];
  for (let i = 0; i < depth; i++) {
    intervals = intervals.flatMap(([a, b]) => {
      const quarter = (b - a) / 4;
      return [
        [a, a + quarter],
        [b - quarter, b],
      ];
    });
  }
  return intervals;
}

// The picture is a linear projection of eight independent binary coordinates.
const axes = samples(8, (_, i) => {
  const theta = (TAU * i) / 8 + 0.17;
  const radius = 31 + (i % 3) * 5;
  return [
    radius * Math.cos(theta),
    0.69 * radius * Math.sin(theta),
    18 * Math.sin(theta * 3 + 0.9),
  ];
}).slice(0, 8);

export const addresses = Array.from({ length: 256 }, (_, n) =>
  axes.reduce(
    (point, axis, bit) =>
      point.map((v, k) => v + axis[k] * (n & (1 << bit) ? 1 : -1)),
    [0, 0, 0],
  ),
);

export const addressEdges = axes.flatMap((_, bit) =>
  addresses.flatMap((_, n) =>
    n & (1 << bit) ? [] : [{ from: n, to: n | (1 << bit), bit }],
  ),
);
