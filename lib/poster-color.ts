/**
 * The one colour a poster lends its event's header. Only the hue is taken: the
 * header sets how light and how strong it is, so a dark or a brown poster can't
 * make it muddy. A poster with no real colour lends none.
 */

/** Hue in degrees and strength, in OKLab: there a dark blue and a pale one share a hue. */
function hueAndChroma(r: number, g: number, b: number) {
  const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { hue: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360, chroma: Math.hypot(a, bb), light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s };
}

const BINS = 24;

/** The hue most of a picture's colour has, from its RGBA pixels. Null when it is black, white and grey, or brown. */
export function mainHue(pixels: ArrayLike<number>): number | null {
  const weight = new Array<number>(BINS).fill(0);
  const sum = Array.from({ length: BINS }, () => [0, 0]);
  let seen = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    seen++;
    const { hue, chroma, light } = hueAndChroma(pixels[i], pixels[i + 1], pixels[i + 2]);
    // Skin, wood and paper: warm, and neither bright nor strong.
    const brown = hue > 25 && hue < 105 && (chroma < 0.11 || light < 0.55);
    if (chroma < 0.05 || light < 0.2 || brown) continue;
    const bin = Math.floor(hue / (360 / BINS)) % BINS;
    weight[bin] += chroma;
    sum[bin][0] += chroma * Math.cos((hue * Math.PI) / 180);
    sum[bin][1] += chroma * Math.sin((hue * Math.PI) / 180);
  }
  // A colour often falls on the edge of two bins, so each counts its neighbours too.
  const near = weight.map((w, i) => w + weight[(i + 1) % BINS] + weight[(i + BINS - 1) % BINS]);
  const best = near.indexOf(Math.max(...near));
  if (!seen || near[best] / seen < 0.008) return null;
  const [x, y] = [-1, 0, 1].reduce(([a, b], d) => [a + sum[(best + d + BINS) % BINS][0], b + sum[(best + d + BINS) % BINS][1]], [0, 0]);
  return Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
