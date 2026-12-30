import wasmUrl from "./neuron.wasm?url";
import samples from "../training/paths.json";
import { bindModel, type Drawing } from "./inference";
export { raster, type Drawing, type Signal } from "./inference";
export const examples: Drawing[] = samples;
export async function loadModel() {
  const { instance } = await WebAssembly.instantiate(
    await (await fetch(wasmUrl)).arrayBuffer(),
  );
  return bindModel(instance);
}
