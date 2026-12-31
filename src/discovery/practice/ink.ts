import { raster, type Drawing } from "../../inference.ts";

export function print(ink: Drawing) {
  return { ink, pixels: raster(ink), draft: false };
}
type Print = ReturnType<typeof print>;

// The pad appends immutable points. Ink combines by maximum, never by sum.
// During a long stroke only visit the new segments. Replacements, undo and
// edits to the prefix always go through the complete rasterizer.
export function extend(previous: Print, ink: Drawing): Print {
  const i = ink.length - 1;
  const prefix = previous.ink[i];
  if (
    !prefix ||
    ink.length !== previous.ink.length ||
    prefix.length < 8 ||
    ink[i].length <= prefix.length ||
    !previous.ink.every((stroke, j) => j === i || ink[j] === stroke) ||
    !prefix.every((point, j) => ink[i][j] === point)
  )
    return print(ink);
  const pixels = raster([ink[i].slice(prefix.length - 1)]);
  for (let k = 0; k < pixels.length; k++)
    pixels[k] = Math.max(pixels[k], previous.pixels[k]);
  return { ink, pixels, draft: true };
}

// The exact canonical raster is authoritative when lifting the pen, even
// if floating-point projection at a shared endpoint were to round differently.
export function settle(mark: Print) {
  if (!mark.draft) return mark;
  const pixels = raster(mark.ink);
  return {
    ink: mark.ink,
    pixels: pixels.every((x, i) => mark.pixels[i] === x) ? mark.pixels : pixels,
    draft: false,
  };
}
