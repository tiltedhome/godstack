// Each light keeps its identity as one movement's arrangement becomes the next.
const tau = 2 * Math.PI;
const { sin, cos, sqrt } = Math;
const count = 48;
export function position(stage, i, time) {
  const u = (i + 0.5) / count,
    t = u * tau;
  const ring = i % 4,
    group = Math.floor(i / 4);
  switch (stage) {
    case 0: {
      // Beads threaded on the rose.
      const a = t + time * 0.15,
        r = 83 * cos(5 * a);
      return [r * cos(a), r * sin(a), 29 + 21 * sin(5 * a)];
    }
    case 1: {
      // One winding around two circular dimensions.
      const a = t + time * 0.23,
        r = 59 + 18 * cos(3 * a);
      return [r * cos(2 * a), r * sin(2 * a), 35 + 29 * sin(3 * a)];
    }
    case 2: {
      // Inner bodies overtake the outer ones.
      const r = 27 + 21 * ring,
        a = (group * tau) / 12 + time * (60 / r) ** 1.5;
      return [
        r * cos(a),
        r * sin(a) * cos(0.27 * ring),
        30 + r * sin(a) * sin(0.27 * ring),
      ];
    }
    case 3: {
      // A golden-angle cluster inherits the makers' orbital lights.
      const z = 1 - 2 * u,
        r = 70 * sqrt(1 - z * z),
        a = i * Math.PI * (3 - sqrt(5)) + time * 0.35;
      return [r * cos(a), r * sin(a), 32 + 58 * z];
    }
    case 4:
      return [0, 0, 20]; // Leave the projection experiment unobstructed.
    case 5: {
      // Packets travel along the edges of a rotating cube.
      const edge = i % 12,
        axis = Math.floor(edge / 4),
        corner = edge % 4;
      const q = [corner & 1 ? 46 : -46, corner & 2 ? 46 : -46];
      q.splice(axis, 0, 46 * sin(time + i * 0.8));
      return [
        q[0] * cos(time * 0.2) - q[1] * sin(time * 0.2),
        q[0] * sin(time * 0.2) + q[1] * cos(time * 0.2),
        q[2] + 30,
      ];
    }
    case 6: {
      // Daughter shells bud around their parent.
      const a = (group * tau) / 12,
        b = (ring * tau) / 4 + time;
      const r = 53 + (11 + 5 * sin(time)) * cos(b);
      return [
        r * cos(a),
        r * sin(a),
        36 + 24 * sin(b) + 16 * sin(3 * a + time),
      ];
    }
    default: {
      // The scattered witnesses close into a single ring at handover.
      const a = t + time * 0.18;
      return [100 * cos(a), 100 * sin(a), 12 + 10 * sin(2 * a)];
    }
  }
}
export function drawConstellation(ctx, project, from, to, blend, time, signal) {
  const opacity = from === 4 ? blend : to === 4 ? 1 - blend : 1;
  if (opacity < 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const lights = Array.from({ length: count }, (_, i) => {
    const dst = position(to, i, time);
    const src = blend < 1 ? position(from, i, time) : dst;
    const q = dst.map((v, k) => src[k] + (v - src[k]) * blend);
    // Inspection draws the witnesses into one filament, then releases them.
    const fold = Math.sin(Math.PI * signal) ** 4;
    q[0] += (175 * (i / (count - 1) - 0.5) - q[0]) * fold;
    q[1] *= 1 - fold;
    q[2] += (25 + 7 * sin(i * 0.24 + signal * tau) - q[2]) * fold;
    return { p: project(...q), height: q[2] };
  });
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = "rgba(200,225,218,.34)";
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const [x, y] = lights[i].p;
    const [u, v] = lights[(i + (to === 2 ? 4 : 1)) % count].p;
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
  }
  ctx.stroke();
  for (const {
    p: [x, y],
    height,
  } of lights.sort((a, b) => a.height - b.height)) {
    const r = Math.max(0.75, 1.55 + height * 0.012);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3.5);
    halo.addColorStop(0, "#ffedb9");
    halo.addColorStop(0.24, "#eac78c");
    halo.addColorStop(0.43, "#d6bc8544");
    halo.addColorStop(1, "#d6bc8500");
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 3.5, y - r * 3.5, r * 7, r * 7);
  }
  ctx.restore();
}
