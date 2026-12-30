import { useLayoutEffect, useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";
import { layout, scene } from "../brain/anatomy";
import { readNetwork } from "../brain/network";
import { canvasPaint } from "../brain/canvas";
import type { Frame } from "../brain/paint";
import { type Model } from "./story";
import type { Signal } from "../model";

// Render the same projection once for the menu. No animation loop.
export function Portrait({ model, signal }: { model: Model; signal: Signal }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = useMemo(() => {
    const net = readNetwork(model.weight);
    return scene(net, layout(net, true), signal, null);
  }, [model, signal]);
  useLayoutEffect(() => {
    const plate = canvasPaint(canvas.current!, false);
    const camera = new PerspectiveCamera(32, 1.4, 0.1, 100);
    camera.position.set(0, 0, 15);
    camera.updateMatrixWorld();
    const frame: Frame = {
      camera,
      width: 700,
      height: 500,
      ratio: 1,
      scene: data,
      time: 0,
      focus: false,
      follow: null,
      detail: 1,
    };
    plate.draw(frame);
    plate.dispose();
  }, [data]);
  return (
    <canvas
      ref={canvas}
      width="700"
      height="500"
      className="ds-art"
      aria-hidden="true"
    />
  );
}
