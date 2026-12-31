import { useLayoutEffect, useRef, useState, type RefObject } from "react";

// The page scrolls normally. Derive positions from the actual chapters, including
// wrapped text, zoom and the extra space below a pinned illustration on phones.
export function useJourney(active: boolean, resume: RefObject<number>) {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [slice, setSlice] = useState(50);
  const split = useRef(slice);
  const stops = useRef<number[]>([]);
  const selectors = "[data-beat]";
  const jump = (n: number) => {
    const target = root.current!.querySelectorAll<HTMLElement>(selectors)[n];
    target.focus({ preventScroll: true });
    window.scrollTo({
      top: stops.current[n],
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };
  useLayoutEffect(() => {
    if (!active) return;
    const main = root.current!;
    const frame = main.querySelector<HTMLElement>(".es-frame")!;
    const header = main.querySelector<HTMLElement>(".es-head")!;
    const steps = Array.from(main.querySelectorAll<HTMLElement>(selectors));
    const mobile = matchMedia(
      "(max-width: 800px) and (min-height: 521px), (max-width: 599px)",
    );
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    let raf = 0,
      last = -1,
      end = 0;
    const paint = () => {
      raf = 0;
      const y = window.scrollY;
      const pos = stops.current;
      const phase = (n: number) => clamp((y - pos[n]) / (pos[n + 1] - pos[n]));
      const t1 = phase(0),
        t2 = phase(1);
      const beat = pos.reduce(
        (current, offset, i) =>
          i && y >= (offset + pos[i - 1]) / 2 ? i : current,
        0,
      );
      if (beat !== last) {
        last = beat;
        setStep(beat);
      }
      const blend = reduce.matches ? +(beat >= 1) : clamp((t1 - 0.17) / 0.34);
      const fold = reduce.matches ? +(beat >= 2) : clamp((t2 - 0.46) / 0.39);
      const css = main.style;
      css.setProperty("--ex-progress", String(clamp(y / end)));
      if (beat > 2 && frame.dataset.done === "yes") return;
      frame.dataset.done = beat > 2 ? "yes" : "no";
      css.setProperty("--ex-ink", String((1 - blend) * split.current));
      css.setProperty("--ex-cover", String(clamp(2 - 2 * blend)));
      css.setProperty(
        "--ex-read",
        String(clamp(3 * blend - 2) * clamp(1 - fold * 3)),
      );
      css.setProperty("--ex-fold", String(fold));
      css.setProperty("--ex-web", String(clamp((fold - 0.34) * 1.52)));
    };
    const update = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const layout = () => {
      const top =
        header.offsetHeight + (mobile.matches ? frame.offsetHeight : 0);
      // Keep the heading below the sticky figure when a chapter is taller
      // than the remaining window. The pad follows the end of the figure.
      stops.current = steps.map((el, i) => {
        if (i === 0) return 0;
        const start = el.getBoundingClientRect().top + window.scrollY;
        if (i === steps.length - 1) return start - header.offsetHeight;
        const room = Math.max(0, innerHeight - top - el.offsetHeight);
        return Math.max(1, start - top - room / 2);
      });
      end = Math.max(1, main.offsetHeight - innerHeight);
      update();
    };
    const observer = new ResizeObserver(layout);
    [main, frame, ...steps].forEach((el) => observer.observe(el));
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", update, { passive: true });
    reduce.addEventListener("change", update);
    window.scrollTo(0, resume.current);
    layout();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", update);
      reduce.removeEventListener("change", update);
      cancelAnimationFrame(raf);
    };
  }, [active, resume]);
  function wipe(value: number) {
    split.current = value;
    setSlice(value);
    root.current!.style.setProperty("--ex-ink", String(value));
  }
  return { root, step, slice, wipe, jump };
}
