import {
  CatmullRomCurve3,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import { type Node, type Scene, position } from "./anatomy.ts";
import { type Unit, same } from "./network.ts";
import { type Painter, type Frame, visible, project } from "./paint.ts";
import { canvasPaint } from "./canvas.ts";
import { webgl } from "./gl.ts";

export type Mode = "Orbit" | "Fly" | "Tour" | "Follow";
export type Settings = {
  mode: Mode;
  paused: boolean;
  active: boolean;
  focus: boolean;
  low: boolean;
  scene: Scene;
};
type Events = {
  inspect: (n: Unit) => void;
  orbit: () => void;
  finish: () => void;
  progress: (fraction: number) => void;
  renderer: (name: string) => void;
  preview: (u: Unit) => void;
};
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
function smooth(t: number) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}
const up = new Vector3(0, 1, 0);
const home = new Vector3(0, 0, 15);
const tour = new CatmullRomCurve3([
  home,
  new Vector3(-5, 2, 10),
  new Vector3(-6.1, 2.1, 3.2),
  new Vector3(-3.5, 0.9, 1.35),
  new Vector3(0.2, 0.6, 0.02),
  new Vector3(3.75, 1.55, -0.82),
  new Vector3(6.4, 1.9, -0.32),
  new Vector3(5.4, -1.25, 3.7),
  new Vector3(1.2, -2.65, 3.2),
  new Vector3(-1, -2.9, 6.4),
  home,
]);
const gaze = new CatmullRomCurve3([
  new Vector3(),
  new Vector3(-1, 0.9, 0),
  new Vector3(-2, 1.8, 0),
  new Vector3(0.4, 1.4, -0.1),
  new Vector3(3.4, 0.75, -0.8),
  new Vector3(5.3, 1, 0.1),
  new Vector3(3.3, 0.75, 0.8),
  new Vector3(1.2, -0.7, 0),
  new Vector3(0.45, -2.5, 0),
  new Vector3(0.2, -1.8, 0),
  new Vector3(),
]);

export function createViewer(
  host: HTMLDivElement,
  pin: HTMLButtonElement,
  events: Events,
) {
  const camera = new PerspectiveCamera(36, 1, 0.035, 120);
  camera.rotation.order = "YXZ";
  camera.position.copy(home);
  const target = new Vector3(),
    direction = new Vector3(),
    point = new Vector3(),
    screen = new Vector3();
  const start = new Vector3(),
    startRotation = new Quaternion();
  const pointers = new Map<number, { x: number; y: number }>();
  const keys = new Set<string>();
  const moving = document.createElement("canvas");
  const overlay = canvasPaint(moving, true);
  let surface = document.createElement("canvas"),
    paint: Painter | undefined,
    gl: WebGL2RenderingContext | null = null;
  let settings: Settings,
    frame: Frame,
    disposed = false;
  let distance = 15,
    elapsed = 0,
    journey = 0,
    lastMark = -1;
  let dirty = true,
    resize = true,
    id = 0,
    last = 0,
    moveUntil = 0,
    slow = 0,
    fast = 0,
    quality = 2;
  let startX = 0,
    startY = 0,
    dragged = false,
    pinch = 0,
    hover: Node | null = null,
    marked: Node | null = null;
  let autoLow = false,
    takeOver = false;
  host.append(moving);
  function switchPaint() {
    paint?.dispose();
    surface.removeEventListener("webglcontextlost", lost);
    if (gl && !gl.isContextLost())
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    gl = null;
    surface.remove();
    surface = document.createElement("canvas");
    host.prepend(surface);
    let gpu: Painter | undefined;
    if (!settings.scene.graph.sheet && !settings.low && !autoLow) {
      try {
        gl = surface.getContext("webgl2", {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: "low-power",
        });
        if (gl) gpu = webgl(gl);
      } catch {
        gpu = undefined;
      }
    }
    if (!gpu && gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      gl = null;
      surface.remove();
      surface = document.createElement("canvas");
      host.prepend(surface);
    }
    if (gpu) surface.addEventListener("webglcontextlost", lost);
    paint = gpu ?? canvasPaint(surface, false);
    host.dataset.renderer = gpu ? "WebGL" : "Canvas";
    events.renderer(host.dataset.renderer);
    resize = dirty = true;
  }
  function lost(e: Event) {
    e.preventDefault();
    autoLow = true;
    switchPaint();
    wake();
  }
  const playing = () => settings?.active && !document.hidden && !disposed;
  function wake() {
    if (!id && playing()) id = requestAnimationFrame(tick);
  }
  function invalidate() {
    dirty = true;
    moveUntil = performance.now() + 180;
    wake();
  }
  function cancel() {
    cancelAnimationFrame(id);
    id = last = 0;
    keys.clear();
    pointers.clear();
    hover = null;
  }
  function visibility() {
    if (playing()) {
      resize = dirty = true;
      wake();
    } else cancel();
  }
  const observer = new ResizeObserver(() => {
    if (
      !frame ||
      frame.width !== host.clientWidth ||
      frame.height !== host.clientHeight
    ) {
      resize = true;
      wake();
    }
  });

  document.addEventListener("visibilitychange", visibility);

  function size() {
    const width = host.clientWidth,
      height = host.clientHeight;
    if (!width || !height) return false;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      gl ? 1.65 : 1.3,
      Math.sqrt((gl ? 2700000 : 1800000) / (width * height)),
    );
    for (const canvas of [surface, moving]) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    frame.width = width;
    frame.height = height;
    frame.ratio = ratio;
    camera.aspect = width / height;
    resize = false;
    dirty = true;
    return true;
  }
  // In the inspector and journey the host itself occupies the free
  // rectangle. Fit the camera to that rectangle, including after rotation.
  function lens() {
    const { width: w, height: h } = frame;
    const framed = settings.focus || guided();
    const portrait = w < 720 && h > w;
    const span = Math.max(
      10.9,
      (12.55 * h) / w,
      (8.6 * h) /
        Math.max(1, h - (framed ? 0 : portrait ? 255 : h < 420 ? 78 : 170)),
    );
    const close =
      settings.mode === "Fly" || settings.focus
        ? 1
        : guided()
          ? Math.min(1, journey * 5, (1 - journey) * 6)
          : 0;
    const spanY =
      span + (Math.max(12, Math.min(span, 17)) - span) * smooth(close);
    camera.fov = (2 * Math.atan(spanY / 30) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = framed
      ? 0
      : portrait
        ? -78 / h
        : -0.06;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  const guided = () => settings.mode === "Tour" || settings.mode === "Follow";
  function orbit() {
    camera.position
      .set(0, 0, distance)
      .applyQuaternion(camera.quaternion)
      .add(target);
  }
  function homeView() {
    distance = 15;
    target.set(0, 0, 0);
    camera.position.copy(home);
    camera.rotation.set(0, 0, 0);
    hover = null;
    dirty = true;
    wake();
  }
  function manual() {
    if (guided()) {
      takeOver = true;
      events.orbit();
      distance = clamp(camera.position.length(), 1.5, 20);
      target
        .copy(camera.position)
        .addScaledVector(camera.getWorldDirection(direction), distance);
    }
  }
  function turn(dx: number, dy: number) {
    manual();
    const sign = settings.mode === "Fly" ? -1 : 1;
    camera.rotation.y -= dx * 0.005 * sign;
    camera.rotation.x = clamp(camera.rotation.x - dy * 0.005 * sign, -1.5, 1.5);
    if (settings.mode !== "Fly") orbit();
    invalidate();
  }
  function travel(step: number, side = 0, lift = 0) {
    camera.getWorldDirection(direction);
    camera.position.addScaledVector(direction, step);
    camera.position.addScaledVector(direction.cross(up).normalize(), side);
    camera.position.y += lift;
    camera.position.clampLength(0, 29);
    invalidate();
  }
  function zoom(amount: number) {
    manual();
    if (settings.mode === "Fly") travel(amount * 3);
    else {
      distance = clamp(distance * Math.exp(-amount), 0.55, 29);
      orbit();
      invalidate();
    }
  }
  function aim(n: Unit) {
    const p = settings.scene.graph.nodes[n.layer][n.index].p;
    target.copy(p);
    distance = 4;
    camera.rotation.set(0, 0, 0);
    orbit();
    invalidate();
  }
  function guide() {
    const { route } = settings.scene;
    const t = journey;
    if (settings.mode === "Tour") {
      tour.getPoint(t, camera.position);
      gaze.getPoint(t, point);
      camera.lookAt(point);
    } else if (route.length) {
      // Keep the pulse on the literal sampled fiber. The chase camera
      // tracks a wider, smoothed window to avoid vibrating with each bend.
      const x = clamp((t - 0.09) / 0.8, 0, 1) * route.length;
      frame.follow = x;
      const at = (value: number) => {
        const i = clamp(Math.floor(value), 0, route.length - 1);
        return position(route[i], value - i, direction);
      };
      point.copy(at(x));
      camera.position.set(0, 0, 0);
      for (let j = -4; j <= 4; j++) camera.position.add(at(x + 0.045 * j));
      camera.position.multiplyScalar(1 / 9).addScaledVector(up, 0.67);
      // Include the source and destination around the pulse, even near the input tiles.
      camera.position.z += 6.9;
      camera.position.x += Math.sin(t * 5) * 0.75;
      const back = smooth((t - 0.9) / 0.1);
      camera.position.lerp(home, back);
      point.multiplyScalar(1 - back);
      camera.lookAt(point);
    }
    const intro = smooth(t / (settings.mode === "Tour" ? 0.13 : 0.09));
    camera.position.lerp(start, 1 - intro);
    camera.quaternion.slerp(startRotation, 1 - intro);
    const mark = Math.round(t * (settings.paused ? 1000 : 220));
    if (lastMark !== mark) {
      lastMark = mark;
      events.progress(t);
    }
  }
  function scrub(t: number) {
    journey = clamp(t, 0, 1);
    dirty = true;
    wake();
  }
  function update(next: Settings) {
    const prev = settings;
    settings = next;
    if (!next.active) {
      observer.disconnect();
      cancel();
      return;
    }
    if (!frame)
      frame = {
        camera,
        width: 1,
        height: 1,
        ratio: 1,
        time: 0,
        follow: null,
        scene: next.scene,
        focus: next.focus,
        detail: 2,
      };
    if (!prev?.active) {
      observer.observe(host);
      resize = true;
    }
    if (
      !paint ||
      next.low !== prev?.low ||
      next.scene.graph.sheet !== prev?.scene.graph.sheet
    ) {
      autoLow = false;
      switchPaint();
    }
    if (next.mode !== prev?.mode) {
      if (guided()) {
        start.copy(camera.position);
        startRotation.copy(camera.quaternion);
        journey = 0;
        lastMark = -1;
      } else if (next.mode === "Orbit" && !takeOver) homeView();
      takeOver = false;
      keys.clear();
      hover = null;
      dirty = true;
    }
    if (frame.scene !== next.scene || frame.focus !== next.focus) {
      if (
        next.focus &&
        next.scene.selected &&
        !same(frame.scene.selected, next.scene.selected)
      ) {
        target.copy(next.scene.selected.p);
        distance = 8.5;
        orbit();
      } else if (frame.focus && !next.focus && next.mode === "Orbit")
        homeView();
      marked = null;
      frame.scene = next.scene;
      frame.focus = next.focus;
      hover = null;
      dirty = true;
    }
    if (next.paused !== prev?.paused) {
      last = 0;
      keys.clear();
    }
    wake();
  }
  function markPin() {
    const s = settings.scene;
    const n = s.selected ?? hover ?? s.path.at(-2);
    if (
      !n ||
      settings.mode !== "Orbit" ||
      pointers.size ||
      (!settings.focus && frame.height < 310 && frame.width > frame.height)
    ) {
      pin.hidden = true;
      return;
    }
    const { x, y, z } = project(frame, n.p, screen);
    if (
      z < 0.2 ||
      x < 20 ||
      x > frame.width - 20 ||
      y < (settings.focus ? 15 : 60) ||
      y > frame.height - (settings.focus ? 15 : 92)
    ) {
      pin.hidden = true;
      return;
    }
    pin.hidden = false;
    pin.style.transform =
      "translate3d(" +
      (x + host.offsetLeft) +
      "px," +
      (y + host.offsetTop) +
      "px,0)";
    // Reserve the zoom column when positioning a tag on the right.
    pin.dataset.side = x > frame.width - 316 ? "left" : "right";
    pin.dataset.high = String(y < (frame.width < 720 ? 253 : 170));
    pin.style.setProperty(
      "--bp-callout",
      clamp(-60, 12 - x, frame.width - 140 - x) + "px",
    );
    if (s.graph.sheet) {
      // Move the callout past the digit scores, or above the drawing on phones.
      const right = project(frame, s.graph.nodes[3][4].p, screen).x;
      const dx = Math.max(56, right + 34 - x);
      const room = x + dx + 150 < frame.width - 76 && frame.width >= 900;
      const above = frame.height * 0.5 - 39 - frame.width * 0.305 - 63;
      const shift = room ? dx : clamp(-64, 12 - x, frame.width - 150 - x);
      const top = room
        ? -78
        : frame.width < 720 && above > 122 && above < y - 54
          ? above - y
          : y < 218
            ? 65
            : -110;
      pin.style.setProperty("--tag-x", shift + "px");
      pin.style.setProperty("--tag-y", top + "px");
      const a = room ? shift : 0,
        b = room ? top + 30 : top < 0 ? top + 48 : top;
      pin.style.setProperty(
        "--leader",
        Math.max(0, Math.hypot(a, b) - 17) + "px",
      );
      pin.style.setProperty("--tilt", Math.atan2(b, a) + "rad");
    }
    if (!same(marked, n)) {
      marked = n;
      events.preview(n);
    }
  }
  function move(dt: number) {
    const held = (code: string) => Number(keys.has(code));
    const speed = dt * (keys.has("ShiftLeft") ? 9 : 4);
    const dx = held("ArrowRight") - held("ArrowLeft"),
      dy = held("ArrowDown") - held("ArrowUp");
    if (dx || dy) turn(dx * 210 * dt, dy * 210 * dt);
    const ahead = held("KeyW") - held("KeyS"),
      side = held("KeyD") - held("KeyA"),
      lift = held("KeyE") - held("KeyQ");
    if (settings.mode === "Fly" && (ahead || side || lift))
      travel(ahead * speed, side * speed, lift * speed);
    else if (ahead) zoom(ahead * dt);
  }
  // Only repaint the fiber surface after camera, model or LOD changes.
  // The separate transparent pulse layer is cheap enough to animate alone.
  function tick(now: number) {
    id = 0;
    if (!playing()) return;
    const ms = last ? now - last : 0;
    const dt = clamp(ms / 1000, 0, 0.1);
    const animate = !settings.paused;
    const flying = guided() && animate;
    if (!gl && !dirty && last && ms < 32 && (animate || keys.size)) {
      wake();
      return;
    }
    last = now;
    if (resize && !size()) {
      last = 0;
      return;
    }
    if (keys.size) move(dt);
    if (animate) elapsed += dt;
    frame.time = elapsed;
    frame.follow = null;
    if (guided()) {
      if (flying)
        journey = Math.min(
          1,
          journey +
            dt /
              (settings.mode === "Tour"
                ? 21
                : 4 + settings.scene.route.length * 3.6),
        );
      guide();
      // lookAt updates the inverse before the chase blends into the starting
      // pose. A paused frame still needs the final transform for the pulse.
      if (!dirty && !flying) camera.updateMatrixWorld();
      dirty = dirty || flying;
    }
    const changing = flying || moveUntil > now || keys.size > 0;
    // Downshift quickly under sustained pressure, recover more slowly
    // and restore the detailed still view when the camera stops.
    if (changing && ms > 0 && ms < 5000) {
      if (ms > 49) {
        slow += ms > 130 ? 4 : 1;
        fast = 0;
      } else if (ms < 24) {
        fast++;
        slow = Math.max(0, slow - 1);
      }
      if (slow >= 5) {
        if (quality > 0) quality--;
        else if (gl && ms > 100) {
          autoLow = true;
          switchPaint();
          size();
        }
        slow = 0;
      }
      if (fast >= 36) {
        quality = Math.min(2, quality + 1);
        fast = 0;
      }
    }
    const near = camera.position.length() < 10;
    const level = changing
      ? gl
        ? Math.min(quality + (near && quality > 0 ? 1 : 0), 3)
        : 0
      : near
        ? gl
          ? 3
          : 2
        : gl
          ? 2
          : 1;
    if (level !== frame.detail) {
      dirty = true;
      frame.detail = level;
    }
    if (dirty) {
      lens();
      paint!.draw(frame);
      dirty = false;
    }
    overlay.draw(frame);
    markPin();
    if (flying && journey >= 1) {
      events.finish();
      return;
    }
    if (animate || keys.size || moveUntil > now) wake();
    else last = 0;
  }

  function pick(e: PointerEvent) {
    if (!frame || !settings.active) return null;
    const r = host.getBoundingClientRect();
    const x = e.clientX - r.left,
      y = e.clientY - r.top;
    let best = e.pointerType === "touch" ? 29 : 18,
      hit: Node | null = null;
    for (const group of frame.scene.graph.nodes)
      for (const n of group) {
        if (!visible(frame.scene, n, frame.detail)) continue;
        const p = project(frame, n.p, screen);
        if (p.z < 0.12) continue;
        const d =
          Math.hypot(p.x - x, p.y - y) -
          (n.layer === 0 ? 0 : 1.7 * frame.scene.activity(n));
        if (d < best) {
          hit = n;
          best = d;
        }
      }
    return hit;
  }
  function gap() {
    const [a, b] = pointers.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || !playing()) return;
    host.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startX = e.clientX;
    startY = e.clientY;
    dragged = pointers.size > 1;
    if (dragged) pinch = gap();
    hover = null;
    wake();
  }
  function pointer(e: PointerEvent) {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "mouse" && !pointers.size && !guided()) {
        hover = pick(e);
        host.style.cursor = hover ? "pointer" : "";
        wake();
      }
      return;
    }
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (
      !dragged &&
      Math.hypot(e.clientX - startX, e.clientY - startY) <
        (e.pointerType === "touch" ? 8 : 4)
    )
      return;
    dragged = true;
    if (pointers.size > 1) {
      const next = gap();
      zoom(Math.log(next / pinch));
      pinch = next;
    } else turn(dx, dy);
  }
  function end(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    if (!dragged && e.type === "pointerup") {
      const n = pick(e);
      if (n) events.inspect(n);
    }
    wake();
  }
  function leave(e: PointerEvent) {
    if (e.relatedTarget instanceof Element && pin.contains(e.relatedTarget))
      return;
    hover = null;
    wake();
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    zoom(clamp(-e.deltaY * (e.deltaMode ? 0.035 : 0.0015), -0.58, 0.58));
  }
  function key(code: string, pressed: boolean) {
    if (pressed && !keys.has(code)) {
      keys.add(code);
      // A quick tap can start and finish between consecutive frames.
      if (code !== "ShiftLeft" && frame && playing()) move(0.03);
    }
    if (!pressed) keys.delete(code);
    wake();
  }
  function blur() {
    keys.clear();
    pointers.clear();
    wake();
  }
  host.addEventListener("pointerdown", down);
  host.addEventListener("pointermove", pointer);
  host.addEventListener("pointerup", end);
  host.addEventListener("pointercancel", end);
  host.addEventListener("lostpointercapture", end);
  host.addEventListener("pointerleave", leave);
  host.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("blur", blur);
  function destroy() {
    disposed = true;
    cancel();
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("blur", blur);
    host.removeEventListener("pointerdown", down);
    host.removeEventListener("pointermove", pointer);
    host.removeEventListener("pointerup", end);
    host.removeEventListener("pointercancel", end);
    host.removeEventListener("lostpointercapture", end);
    host.removeEventListener("pointerleave", leave);
    host.removeEventListener("wheel", wheel);
    surface.removeEventListener("webglcontextlost", lost);
    paint?.dispose();
    overlay.dispose();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    surface.remove();
    moving.remove();
  }
  return { update, key, zoom, homeView, scrub, aim, destroy };
}
