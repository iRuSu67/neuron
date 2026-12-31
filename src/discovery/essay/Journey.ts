import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

// Ink plate geometry in a 600 × 440 illustration. The two close-ups share
// one chapter. The last position holds still while the pad enters the view.
const poses = [
  [120, 24, 360],
  [30, 48, 332],
  [18, 56, 244],
  [9, 96, 162],
  [24, 36, 256],
  [24, 36, 256],
  [24, 36, 256],
];
const chapters = [0, 1, 1, 2, 3, 4, 5];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (x: number) => x * x * (3 - 2 * x);
export type Stop = number | "sum";

export function useJourney(active: boolean, resume: RefObject<number>) {
  const root = useRef<HTMLElement>(null);
  const [pose, setPose] = useState(0);
  const stops = useRef<number[]>([]);
  const jump = useCallback((n: Stop) => {
    const index = n === "sum" ? 2 : chapters.indexOf(n);
    const target = root.current!.querySelectorAll<HTMLElement>(
      "[data-scene], .es-own-section",
    )[index];
    target.focus({ preventScroll: true });
    window.scrollTo({
      top: stops.current[index],
      behavior:
        Math.abs(stops.current[index] - window.scrollY) > innerHeight * 1.6 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  }, []);
  useLayoutEffect(() => {
    if (!active) return;
    const main = root.current!;
    const get = (s: string) => main.querySelector<HTMLElement>(s)!;
    const header = get(".es-head"),
      progress = get(".es-progress i"),
      frame = get(".es-frame"),
      plate = get(".es-plate");
    const scenes = Array.from(
      main.querySelectorAll<HTMLElement>("[data-scene], .es-own-section"),
    );
    const groups = Array.from(frame.querySelectorAll<SVGElement>("[data-art]"));
    const threads = frame.querySelectorAll<SVGPathElement>(".es-thread");
    const neuron =
      frame.querySelector<SVGGElement>("[data-neuron]")!.transform.baseVal[0]
        .matrix;
    const target = [neuron.e, neuron.f];
    const ink = get(".es-ink"),
      stencil = get(".es-stencil");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0,
      last = -1,
      end = 1,
      previous = -1;
    let width = innerWidth,
      height = innerHeight,
      readingY = window.scrollY;
    let intervals: number[][] = [];
    const paint = () => {
      raf = 0;
      const y = window.scrollY;
      readingY = y;
      progress.style.transform = "scaleX(" + clamp(y / end) + ")";
      let i = 0;
      while (i < intervals.length - 1 && y >= intervals[i][1]) i++;
      const [start, finish] = intervals[i];
      const t = clamp((y - start) / (finish - start));
      const time = Math.min(
        5,
        reduced.matches ? i + Number(t >= 0.5) : i + smooth(t),
      );
      const bridge = time > 2.36 && time < 2.8;
      const next = bridge ? 2 : i === 5 && t >= 0.5 ? 6 : Math.round(time);
      if (next !== last) {
        last = next;
        setPose(next);
      }
      if (previous === time) return;
      previous = time;
      // Keep labels clear of the moving grid. No two captions
      // occupy the same space, even if a scroll stops between headings.
      const position =
        time < 1
          ? clamp((time - 0.23) / 0.27)
          : time < 2
            ? 1 + clamp((time - 1.1) / 0.4)
            : time < 3
              ? 2 + clamp((time - 2.36) / 0.44)
              : time < 4
                ? 3 + clamp((time - 3.5) * 2)
                : time;
      const a = Math.floor(position),
        mix = position - a;
      const [x, top, size] = poses[a].map(
        (v, k) => v + (poses[a + 1][k] - v) * mix,
      );
      plate.style.transform =
        "translate(" +
        x / 3.6 +
        "%," +
        top / 3.6 +
        "%) scale(" +
        size / 360 +
        ")";
      const scene = bridge
        ? "bridge"
        : time > 0.23 && time < 0.5
          ? "count"
          : String(next);
      if (frame.dataset.sceneArt !== scene) frame.dataset.sceneArt = scene;
      if (next === 1) {
        const p = Number(plate.dataset.cell);
        const d = `M${x + (size * ((p % 12) + 1)) / 12 + 3} ${top + (size * (Math.floor(p / 12) + 0.5)) / 12}H386L435 159`;
        threads.forEach((thread) => thread.setAttribute("d", d));
      }
      for (const group of groups) {
        const name = group.dataset.art!;
        const show =
          name === "point"
            ? next === 1 || (next === 2 && !bridge)
            : name === "stencil"
              ? next === 2
              : name === scene;
        const display = show ? "inline" : "none";
        if (group.style.display !== display) group.style.display = display;
      }
      if (time <= 1 || ink.style.visibility !== "hidden") {
        ink.style.setProperty("--cover", String(1 - smooth(clamp(time * 2))));
        ink.style.visibility = time >= 0.5 ? "hidden" : "visible";
      }
      if (next === 2) {
        const close = smooth(clamp((time - 2.36) / 0.44));
        const size = bridge ? 0.41 - 0.35 * close : 1;
        const cx = bridge ? 317 + (target[0] - 317) * close : 460;
        const cy = 178 + (target[1] - 178) * close;
        stencil.style.transform =
          "translate(" +
          (cx - 122 * size) +
          "px," +
          (cy - 122 * size) +
          "px) scale(" +
          size +
          ")";
      }
    };
    const update = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const layout = () => {
      const h = header.offsetHeight;
      const top =
        h + (get(".es-mobile-go").offsetHeight ? frame.offsetHeight : 0);
      const room = Math.max(1, innerHeight - top);
      const y = window.scrollY;
      const starts = scenes.map((s) => s.getBoundingClientRect().top + y - top);
      const pos = scenes.map((s, i) =>
        i === 0
          ? 0
          : i === 6
            ? starts[i] + top - h
            : starts[i] - Math.max(0, (room - s.offsetHeight) / 2),
      );
      const old = stops.current;
      const resized = width !== innerWidth || height !== innerHeight;
      width = innerWidth;
      height = innerHeight;
      stops.current = pos;
      // Tall or enlarged chapters may be much deeper than one screen.
      // Change scene as the next heading moves through the reading area.
      intervals = pos.slice(1).map((to, i) => {
        const gap = Math.max(2, to - pos[i]),
          half = Math.min(room * 0.34, gap * 0.38);
        const mid =
          i === 0
            ? to * 0.57
            : i === 5
              ? to - Math.min(room * 0.23, gap * 0.28)
              : Math.min(
                  to - half,
                  Math.max(
                    pos[i] + half,
                    starts[i + 1] - room * (i === 4 ? 0.61 : 0.49),
                  ),
                );
        return [mid - half, Math.min(to, mid + half)];
      });
      end = Math.max(1, main.offsetHeight - innerHeight);
      // A rotation can otherwise take the reader straight from the
      // question to its answer. Preserve the *fraction* between stops
      // on viewport reflow. No wheel, swipe or scroll event sets scrollY.
      if (resized && old.length && readingY > 0) {
        let i = 0;
        while (i < old.length - 1 && readingY >= old[i + 1]) i++;
        const part = readingY - old[i];
        const remapped =
          pos[i] +
          (i === old.length - 1
            ? part
            : (part * (pos[i + 1] - pos[i])) /
              Math.max(1, old[i + 1] - old[i]));
        if (Math.abs(remapped - y) > 1)
          window.scrollTo({ top: remapped, behavior: "instant" });
      }
      update();
    };
    const observer = new ResizeObserver(layout);
    [main, frame, header, ...scenes].forEach((el) => observer.observe(el));
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", update, { passive: true });
    reduced.addEventListener("change", update);
    layout();
    window.scrollTo(0, resume.current);
    cancelAnimationFrame(raf);
    paint();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", update);
      reduced.removeEventListener("change", update);
      cancelAnimationFrame(raf);
    };
  }, [active, resume]);
  return { root, step: chapters[pose], pose, jump };
}
