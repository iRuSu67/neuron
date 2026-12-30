import { useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { examples, type Drawing } from "../../model";
import { Strokes } from "../Opening";

type Stroke = {
  owner: number;
  previous: Drawing;
  next: Drawing;
  rect: DOMRect;
};

function point(e: PointerEvent, rect: DOMRect) {
  return [
    ((e.clientX - rect.left) * 12) / rect.width,
    ((e.clientY - rect.top) * 12) / rect.height,
  ].map((n) => Math.min(12, Math.max(0, n)));
}

export function Pad({
  ink,
  draw,
  label,
}: {
  ink: Drawing;
  draw: (ink: Drawing) => void;
  label: string;
}) {
  const stroke = useRef<Stroke | null>(null);
  useLayoutEffect(() => {
    if (stroke.current && ink !== stroke.current.next) stroke.current = null;
  }, [ink]);
  function finish(e: PointerEvent, cancel: boolean) {
    const s = stroke.current;
    if (!s || s.owner !== e.pointerId) return;
    stroke.current = null;
    if (cancel) draw(s.previous);
  }
  return (
    <svg
      viewBox="0 0 12 12"
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        if (stroke.current || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.getBoundingClientRect();
        const next = [...(examples.includes(ink) ? [] : ink), [point(e, rect)]];
        stroke.current = { owner: e.pointerId, previous: ink, next, rect };
        draw(next);
      }}
      onPointerMove={(e) => {
        const s = stroke.current;
        if (!s || s.owner !== e.pointerId) return;
        // If a resize or another control interrupted the stroke, don't join
        // a new coordinate system to the old one with a spurious line.
        const r = e.currentTarget.getBoundingClientRect();
        if (
          r.width !== s.rect.width ||
          r.top !== s.rect.top ||
          r.left !== s.rect.left
        ) {
          finish(e, false);
          return;
        }
        const p = point(e, r),
          last = s.next.at(-1)!;
        if (Math.hypot(p[0] - last.at(-1)![0], p[1] - last.at(-1)![1]) < 0.025)
          return;
        s.next = [...s.next.slice(0, -1), [...last, p]];
        draw(s.next);
      }}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
      onLostPointerCapture={(e) => finish(e, true)}
    >
      <Strokes ink={ink} />
    </svg>
  );
}

export function PixelGrid({
  values,
  cell,
}: {
  values: number[];
  cell?: number;
}) {
  return (
    <svg
      className="bp-pixels"
      viewBox="0 0 12 12"
      role="img"
      aria-label={
        cell == null
          ? "12 by 12 ink grid"
          : `Row ${1 + Math.floor(cell / 12)}, column ${1 + (cell % 12)}`
      }
    >
      {values.map((v, i) => (
        <rect
          key={i}
          x={i % 12}
          y={Math.floor(i / 12)}
          width=".95"
          height=".95"
          fill="currentColor"
          opacity={v}
        />
      ))}
      {cell !== undefined && (
        <rect
          x={(cell % 12) + 0.08}
          y={Math.floor(cell / 12) + 0.08}
          width=".84"
          height=".84"
          fill="var(--action)"
          stroke="white"
          strokeWidth=".16"
        />
      )}
    </svg>
  );
}

export function usePadButtons(active = true) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    const surface = container.current!;
    const controller = new AbortController();
    const { signal } = controller;
    let start: Touch | null = null;
    let target: HTMLButtonElement | null = null;
    const isTap = (point: Touch | undefined) =>
      start &&
      point &&
      start.identifier === point.identifier &&
      Math.hypot(
        point.clientX - start.clientX,
        point.clientY - start.clientY,
      ) <= 10;
    surface.addEventListener(
      "touchstart",
      (e) => {
        target =
          e.target instanceof Element
            ? e.target.closest("button:enabled")
            : null;
        start = target && e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true, signal },
    );
    surface.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1 || !isTap(e.touches[0])) start = null;
      },
      { passive: true, signal },
    );
    surface.addEventListener(
      "touchcancel",
      () => {
        start = null;
      },
      { passive: true, signal },
    );
    // A tap just after drawing can yield either a late click or no click.
    // Consume only a completed tap before scrolling moves the target.
    surface.addEventListener(
      "touchend",
      (e) => {
        const activate = e.touches.length === 0 && isTap(e.changedTouches[0]);
        start = null;
        if (activate && e.cancelable && target && surface.contains(target)) {
          e.preventDefault();
          target.click();
        }
      },
      { passive: false, signal },
    );
    return () => controller.abort();
  }, [active]);
  return container;
}
