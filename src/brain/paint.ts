import { Vector3, type PerspectiveCamera } from "three";
import { position, type Node, type Scene, type Wire } from "./anatomy.ts";

export type Frame = {
  camera: PerspectiveCamera;
  width: number;
  height: number;
  ratio: number;
  scene: Scene;
  time: number;
  follow: number | null;
  focus: boolean;
  detail: number;
};
export type Painter = { draw: (frame: Frame) => void; dispose: () => void };
export function budget(f: Frame) {
  return Math.min(
    f.scene.graph.wires.length,
    Math.round(
      (f.scene.large ? [800, 2450, 4450, 8800] : [580, 1420, 2220, 2650])[
        f.detail
      ],
    ),
  );
}
export function visible(s: Scene, n: Node, level: number) {
  return (
    !s.large ||
    n.layer === 0 ||
    n.layer === 3 ||
    level >= 3 ||
    s.prominent(n) ||
    (n.index * 281) % 2048 < [255, 500, 1024][level]
  );
}
// Reduce projected area as more units share a pixel. This keeps activated
// clusters legible on phones and when the near tier resolves all 4,250 units.
export function density(f: Frame) {
  if (!f.scene.large) return 1;
  return (
    (0.65 + 0.35 * Math.min(1, f.width / 970)) * (f.detail === 3 ? 0.74 : 1)
  );
}
export function energy(s: Scene, w: Wire) {
  // Show the strength of a transmitted input, including inhibition. Undo
  // the fan-in divisor for display only, so expanded fibers remain legible.
  const scale =
    !s.large || w.from.layer === 0 ? 1 : w.from.layer === 1 ? 64 : 128;
  return Math.min(
    1,
    Math.sqrt(Math.abs(w.weight) * scale * s.activity(w.from) * 2.7),
  );
}

const pos = new Vector3();
export function pulses(
  f: Frame,
  emit: (p: Vector3, power: number, hero: boolean) => void,
) {
  const { scene: s, time, follow } = f;
  if (follow != null) {
    const i = Math.min(s.route.length - 1, Math.floor(follow));
    if (i >= 0) emit(position(s.route[i], follow - i, pos), 1, true);
    return;
  }
  const count = budget(f);
  for (let i = 0; i < count; i++) {
    const w = s.graph.wires[i];
    if (i % 3 === 1 || (s.large && i % 5 > 1) || !s.activity(w.from)) continue;
    const t = (time * (0.12 + 0.14 * w.phase) + w.phase * 8.72) % 1;
    const e = energy(s, w) * Math.min(1, 10 * t, 10 * (1 - t));
    if (e > 0.08) {
      if (e > 0.6) {
        emit(position(w, Math.max(0, t - 0.013), pos), e * 0.28, false);
        emit(position(w, Math.max(0, t - 0.006), pos), e * 0.5, false);
      }
      emit(position(w, t, pos), e, false);
    }
  }
}

export function project(f: Frame, p: Vector3, out: Vector3) {
  out.copy(p).applyMatrix4(f.camera.matrixWorldInverse);
  const d = -out.z;
  const m = f.camera.projectionMatrix.elements;
  return out.set(
    (1 - m[8] + (m[0] * out.x) / d) * f.width * 0.5,
    (1 + m[9] - (m[5] * out.y) / d) * f.height * 0.5,
    d,
  );
}
export function scaleAt(f: Frame, d: number) {
  return Math.max(
    0.45,
    Math.min(
      4.5,
      (f.height * f.camera.projectionMatrix.elements[5]) / (d * 146),
    ),
  );
}
