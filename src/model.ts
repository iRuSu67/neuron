import wasmUrl from "./neuron.wasm?url";
import samples from "../training/paths.json";
export type Drawing = number[][][];
export const examples: Drawing[] = samples;
export type Signal = {
  layers: number[][];
  winner: number;
  blank: boolean;
  disabled: number[];
};
export function raster(strokes: Drawing) {
  const out = new Float32Array(144);
  for (const path of strokes)
    for (let i = 0; i < path.length; i++) {
      const [a, b] = path[Math.max(0, i - 1)],
        dx = path[i][0] - a,
        dy = path[i][1] - b;
      for (let k = 0; k < 144; k++) {
        const x = (k % 12) + 0.5 - a,
          y = Math.floor(k / 12) + 0.5 - b;
        const t = Math.max(
          0,
          Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy + 1e-9)),
        );
        out[k] = Math.max(
          out[k],
          Math.min(1, 1.15 - Math.hypot(x - dx * t, y - dy * t)),
        );
      }
    }
  return out;
}
export async function loadModel() {
  const { instance } = await WebAssembly.instantiate(
    await (await fetch(wasmUrl)).arrayBuffer(),
  );
  const { memory, buffer, predict, weight } = instance.exports as {
    memory: WebAssembly.Memory;
    weight: (index: number) => number;
    buffer: () => number;
    predict: (a: number, b: number) => void;
  };
  const values = new Float32Array(memory.buffer, buffer(), 202);
  const fromPixels = (
    pixels: ArrayLike<number>,
    disabled: number[],
  ): Signal => {
    values.fill(0);
    values.set(pixels);
    const blank = !values.some(Boolean);
    let a = 0,
      b = 0;
    for (const i of disabled)
      if (i < 32) a |= 1 << i;
      else b |= 1 << (i - 32);
    if (!blank) predict(a, b);
    const layers = [0, 144, 176, 192].map((start, i) =>
      Array.from(values.slice(start, [144, 176, 192, 202][i])),
    );
    return {
      layers,
      winner: blank ? -1 : layers[3].indexOf(Math.max(...layers[3])),
      blank,
      disabled,
    };
  };
  const infer = (ink: Drawing, disabled: number[]) =>
    fromPixels(raster(ink), disabled);
  return Object.assign(infer, { weight, fromPixels });
}
