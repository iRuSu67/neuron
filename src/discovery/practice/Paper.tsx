import {
  memo,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { Pad } from "../understand/Pad";
import type { Drawing } from "../../model";
import { place, resize, same, type Square } from "./cover";

type SheetProps = {
  active: boolean;
  ink: Drawing;
  draw: (value: Drawing) => void;
  begin: () => void;
  abandon: () => void;
  finish: () => void;
};

// Keep the essay's original pad. Retire a stroke at the first exit instead of
// letting a captured finger trace the border and then jump across the paper.
export function Sheet({
  active,
  ink,
  draw,
  begin,
  abandon,
  finish,
}: SheetProps) {
  const [page, turn] = useState(0);
  const [tip, setTip] = useState({ row: 5, col: 5, down: false });
  const owner = useRef<number | null>(null);
  function stop(e: PointerEvent, cancel = false) {
    if (owner.current !== e.pointerId) return;
    owner.current = null;
    if (cancel) abandon();
    else finish();
  }
  useLayoutEffect(() => {
    if (!active) {
      owner.current = null;
      setTip((t) => ({ ...t, down: false }));
    }
  }, [active]);
  return (
    <div
      className="es-pad"
      tabIndex={0}
      role="group"
      aria-label={`Draw with keys. Arrows move. Space starts or ends a stroke. Row ${tip.row + 1}, column ${tip.col + 1}. Pen ${tip.down ? "down" : "up"}.`}
      onBlur={() => {
        if (tip.down) finish();
        setTip((t) => ({ ...t, down: false }));
      }}
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || owner.current !== null)
          return;
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (e.repeat) return;
          if (tip.down) finish();
          else {
            begin();
            draw([...ink, [[tip.col + 0.5, tip.row + 0.5]]]);
          }
          setTip({ ...tip, down: !tip.down });
          return;
        }
        const shift = arrows[e.key];
        if (!shift) return;
        e.preventDefault();
        const { row, col } = place(tip.row + shift[0], tip.col + shift[1], 1);
        if (row === tip.row && col === tip.col) return;
        if (tip.down && ink.length)
          draw([...ink.slice(0, -1), [...ink.at(-1)!, [col + 0.5, row + 0.5]]]);
        setTip({ ...tip, row, col });
      }}
      onPointerDownCapture={(e) => {
        if (owner.current === null && e.button === 0 && e.isPrimary) {
          owner.current = e.pointerId;
          if (tip.down) setTip({ ...tip, down: false });
          begin();
        }
      }}
      onPointerMoveCapture={(e) => {
        if (owner.current !== e.pointerId) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          !e.buttons ||
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        ) {
          e.stopPropagation();
          stop(e);
          turn((n) => n + 1);
        }
      }}
      onPointerUpCapture={(e) => stop(e)}
      onPointerCancelCapture={(e) => stop(e, true)}
      onLostPointerCaptureCapture={(e) => stop(e, true)}
    >
      <Pad
        key={active ? page : -1}
        ink={ink}
        draw={draw}
        label="Draw a number here"
      />
      {!ink.length && <span>Draw here</span>}
      <i
        className="es-tip"
        data-drawing={tip.down}
        aria-hidden="true"
        style={{
          left: (tip.col * 100) / 12 + "%",
          top: (tip.row * 100) / 12 + "%",
        }}
      />
    </div>
  );
}

const Cells = memo(function Cells({ pixels }: { pixels: Float32Array }) {
  return (
    <g className="es-cells" fill="currentColor">
      {Array.from(
        pixels,
        (v, i) =>
          v > 0 && (
            <rect
              key={i}
              x={i % 12}
              y={Math.floor(i / 12)}
              width=".97"
              height=".97"
              opacity={v}
            />
          ),
      )}
    </g>
  );
});

export function Slip({ square }: { square: Square }) {
  const { size: k, row, col } = square;
  const flap = Math.min(k * 0.29, 0.87);
  return (
    <g transform={`translate(${col} ${row})`} className="es-slip">
      <rect width={k} height={k} fill="var(--es-hot)" />
      <path d={`M0 0 H${k} V${k} Z`} fill="white" opacity=".055" />
      <path
        d={`M${k - flap} ${k} l${flap} -${flap} v${flap}Z`}
        fill="var(--ink)"
        opacity=".38"
      />
      <path d={`M${k - flap} ${k} v-${flap} h${flap}Z`} fill="#ffd4a9" />
      {k > 1 && (
        <g transform={`translate(${k / 2} ${k / 2})`} fill="#fff6df">
          {[-0.22, 0, 0.22].map((x) => (
            <g key={x}>
              <circle cx={x} cy="-.11" r=".056" />
              <circle cx={x} cy=".11" r=".056" />
            </g>
          ))}
        </g>
      )}
      <rect
        x=".03"
        y=".03"
        width={k - 0.06}
        height={k - 0.06}
        fill="none"
        stroke="#762406"
        strokeWidth=".06"
      />
    </g>
  );
}

type Gesture = {
  id: number;
  rect: DOMRect;
  dx: number;
  dy: number;
  x: number;
  y: number;
  moved: boolean;
};
type Props = {
  active: boolean;
  pixels: Float32Array;
  square: Square;
  lifted: boolean;
  preview: (value: Square | null) => void;
  move: (value: Square) => void;
  lift: () => void;
};
const arrows: Record<string, number[]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function Table({
  active,
  pixels,
  square,
  lifted,
  preview,
  move,
  lift,
}: Props) {
  const drag = useRef<Gesture | null>(null);
  const { row, col, size } = square;
  useLayoutEffect(() => {
    const reset = () => {
      if (drag.current) {
        drag.current = null;
        preview(null);
      }
    };
    if (!active) {
      reset();
      return;
    }
    window.addEventListener("resize", reset);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("resize", reset);
      window.removeEventListener("blur", reset);
    };
  }, [active, preview]);
  function cancel(e: PointerEvent) {
    if (e.pointerId !== drag.current?.id) return;
    drag.current = null;
    preview(null);
  }
  function update(e: PointerEvent<SVGSVGElement>, end = false) {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (
      r.width !== g.rect.width ||
      r.left !== g.rect.left ||
      r.top !== g.rect.top ||
      (!end && !e.buttons)
    ) {
      cancel(e);
      return;
    }
    const x = (12 * (e.clientX - r.left)) / r.width,
      y = (12 * (e.clientY - r.top)) / r.height;
    if (Math.hypot(x - g.x, y - g.y) > 0.19) g.moved = true;
    const target =
      end && !g.moved
        ? place(
            Math.floor(y) - Math.floor(size / 2),
            Math.floor(x) - Math.floor(size / 2),
            size,
          )
        : place(y - g.dy, x - g.dx, size);
    if (end) {
      drag.current = null;
      preview(null);
      move(target);
    } else if (!same(target, square) || lifted) preview(target);
  }
  return (
    <div className="es-pad es-table">
      <svg
        viewBox="0 0 12 12"
        tabIndex={0}
        role="group"
        aria-label={`12 by 12 ink grid. ${lifted ? "Uncovered." : `Cover ${size} by ${size} from row ${row + 1}, column ${col + 1}.`} Arrows move, plus or minus resize, space lifts or replaces.`}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.altKey || e.metaKey) return;
          const offset = arrows[e.key];
          if (offset) move(place(row + offset[0], col + offset[1], size));
          else if (["+", "=", "-", "_"].includes(e.key))
            move(resize(square, e.key === "-" || e.key === "_" ? -1 : 1));
          else if (e.key === " " || e.key === "Enter") lift();
          else return;
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0 || drag.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (12 * (e.clientX - rect.left)) / rect.width,
            y = (12 * (e.clientY - rect.top)) / rect.height;
          const grip =
            !lifted && x >= col && x < col + size && y >= row && y < row + size;
          const middle = Math.floor(size / 2) + 0.5;
          drag.current = {
            id: e.pointerId,
            rect,
            x,
            y,
            moved: false,
            dx: grip ? x - col : middle,
            dy: grip ? y - row : middle,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          update(e);
        }}
        onPointerMove={(e) => update(e)}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onPointerUp={(e) => update(e, true)}
      >
        <Cells pixels={pixels} />
        {!lifted && <Slip square={square} />}
      </svg>
    </div>
  );
}

export const Miniature = memo(function Miniature({
  pixels,
  square,
}: {
  pixels: Float32Array;
  square?: Square;
}) {
  return (
    <svg className="es-miniature" viewBox="0 0 12 12" aria-hidden="true">
      <Cells pixels={pixels} />
      {square && <Slip square={square} />}
    </svg>
  );
});
