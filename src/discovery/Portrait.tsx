import { useLayoutEffect, useMemo, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { layout, scene } from "../brain/anatomy";
import { readNetwork } from "../brain/network";
import { canvasPaint } from "../brain/canvas";
import { project, type Frame } from "../brain/paint";
import { featured, type Model } from "./story";
import type { Signal } from "../model";

// The opening uses Atlas geometry, with a fixed camera and a separate light
// pass. No WebGL context or duplicate model is needed to enter the story.
export function Portrait({
  model,
  signal,
  playing = false,
  children,
}: {
  model: Model;
  signal: Signal;
  playing?: boolean;
  children?: React.ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const anatomy = useMemo(() => {
    const net = readNetwork(model.weight);
    return { net, graph: layout(net) };
  }, [model]);
  const data = useMemo(
    () => scene(anatomy.net, anatomy.graph, signal, featured),
    [anatomy, signal],
  );
  const time = useRef(0);
  useLayoutEffect(() => {
    const el = host.current!;
    const [base, light] = Array.from(el.querySelectorAll("canvas"));
    const plate = canvasPaint(base, false),
      sparks = canvasPaint(light, true);
    const camera = new PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 15);
    camera.updateMatrixWorld();
    const frame: Frame = {
      camera,
      width: 0,
      height: 0,
      ratio: 1,
      scene: data,
      time: time.current,
      follow: null,
      focus: false,
      detail: 2,
    };
    let id = 0,
      last = 0,
      inView = true;
    function resize() {
      const width = el.clientWidth,
        height = el.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio, 2, 1600 / width);
      Object.assign(frame, {
        width,
        height,
        ratio,
        detail: width < 480 ? 1 : 2,
      });
      for (const c of [base, light]) {
        c.width = Math.round(width * ratio);
        c.height = Math.round(height * ratio);
      }
      camera.aspect = width / height;
      camera.fov =
        (360 / Math.PI) * Math.atan(Math.max(9.5, 11.6 / camera.aspect) / 30);
      camera.updateProjectionMatrix();
      const p = project(frame, data.selected!.p, new Vector3());
      el.style.setProperty("--spot-x", p.x + "px");
      el.style.setProperty("--spot-y", p.y + "px");
      plate.draw(frame);
      sparks.draw(frame);
    }
    function tick(now: number) {
      if (now - last >= 40) {
        time.current += Math.min((now - last) * 0.001, 0.08);
        frame.time = time.current;
        last = now;
        sparks.draw(frame);
      }
      id = requestAnimationFrame(tick);
    }
    function schedule() {
      cancelAnimationFrame(id);
      if (playing && inView && !document.hidden)
        id = requestAnimationFrame(tick);
    }
    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    });
    const size = new ResizeObserver(resize);
    size.observe(el);
    visibility.observe(el);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", schedule);
      size.disconnect();
      visibility.disconnect();
      plate.dispose();
      sparks.dispose();
    };
  }, [data, playing]);
  return (
    <div ref={host} className="ds-portrait">
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" />
      {children}
    </div>
  );
}
