// A small escape-time texture for each sky. The exhibit pans the cached image
// behind the brass rather than iterating a fractal for every display pixel.
const constants = [
  [-0.79, 0.15],
  [-0.4, 0.6],
  [0.285, 0.01],
  [-0.7, 0.38],
  [-0.835, -0.232],
  [-0.7269, 0.1889],
  [0.355, 0.355],
  [-0.79, 0.15],
];
const tints = [
  [132, 188, 187],
  [224, 143, 157],
  [233, 198, 129],
  [215, 153, 120],
  [129, 171, 218],
  [111, 208, 190],
  [185, 155, 215],
  [224, 192, 129],
];
const skies = new Map();
export function sky(stage) {
  if (skies.has(stage)) return skies.get(stage);
  const tile = document.createElement("canvas");
  tile.width = 320;
  tile.height = 224;
  const g = tile.getContext("2d");
  const img = g.createImageData(tile.width, tile.height);
  const [cr, ci] = constants[stage];
  const [red, green, blue] = tints[stage];
  for (let y = 0; y < tile.height; y++) {
    for (let x = 0; x < tile.width; x++) {
      let a = (x / tile.width - 0.5) * 3.9;
      let b = (y / tile.height - 0.5) * 2.75;
      let count = 0;
      while (count < 52 && a * a + b * b < 16) {
        const next = a * a - b * b + cr;
        b = 2 * a * b + ci;
        a = next;
        count++;
      }
      const fraction =
        count === 52
          ? 0
          : (count + 1 - Math.log2(Math.log(Math.hypot(a, b)))) / 52;
      const light = Math.max(0, Math.min(1, fraction));
      const k = 4 * (x + y * tile.width);
      img.data[k] = red + (255 - red) * light;
      img.data[k + 1] = green + (255 - green) * light;
      img.data[k + 2] = blue + (255 - blue) * light;
      img.data[k + 3] = 170 * Math.pow(light, 0.68);
    }
  }
  g.putImageData(img, 0, 0);
  skies.set(stage, tile);
  return tile;
}
